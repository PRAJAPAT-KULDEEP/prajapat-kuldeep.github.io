/* The β figure: 1 + β P₂(cos θ) as a shape you can turn.
   Three.js (three-beta-figure.min.js) is fetched only when the figure comes near the screen.
   Without 3D graphics the flat drawing appears instead and still follows the slider. */
(function () {
  'use strict';

  var LIBRARY = document.currentScript.getAttribute('data-library');
  var STILL = window.matchMedia('(prefers-reduced-motion: reduce)');
  var MAGIC = Math.acos(1 / Math.sqrt(3));      // 54.7°: P₂ is zero here, so β changes nothing
  var START = { yaw: -0.62, pitch: 0.4 };       // first view, in radians
  var LEAN = 0.6;                               // how far it tips up or down, so that it never leaves the frame
  var loading = null;

  // Electrons leaving at angle θ from the polarization, divided by the average over all directions.
  function signal(beta, theta) {
    var c = Math.cos(theta);
    return Math.max(0, 1 + beta * (3 * c * c - 1) / 2);
  }
  function clamp(x, low, high) { return Math.min(high, Math.max(low, x)); }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function number(x) { return x.toFixed(2).replace('-', '−'); }

  // The same curve in the plane that holds the polarization, for the flat drawing.
  function outline(beta) {
    var d = '', i, theta, r;
    for (i = 0; i < 240; i++) {
      theta = 2 * Math.PI * i / 240;
      r = 100 * signal(beta, theta);
      d += (i ? 'L' : 'M') + (r * Math.cos(theta)).toFixed(1) + ' ' + (r * Math.sin(theta)).toFixed(1);
    }
    return d + 'Z';
  }

  function load() {
    loading = loading || new Promise(function (done, failed) {
      var script = document.createElement('script');
      script.src = LIBRARY;
      script.onload = function () { done(window.KPThree); };
      script.onerror = failed;
      document.head.appendChild(script);
    });
    return loading;
  }

  function start(root) {
    var stage = root.querySelector('.beta-figure__stage');
    var slider = root.querySelector('input[type="range"]');
    var value = root.querySelector('output');
    var along = root.querySelector('[data-show="along"]');
    var across = root.querySelector('[data-show="across"]');
    var curve = root.querySelector('.beta-figure__curve');
    var view = null, gliding = 0, seen = false, slow = 0;

    function show() {
      var beta = Number(slider.value);
      var a = number(signal(beta, 0)), b = number(signal(beta, Math.PI / 2));
      value.textContent = number(beta);
      along.textContent = a;
      across.textContent = b;
      curve.setAttribute('d', outline(beta));
      slider.style.setProperty('--at', (beta + 1) / 3);
      slider.setAttribute('aria-valuetext', number(beta) + ': ' + a + ' times the average along the polarization, ' + b + ' times at right angles to it');
      stage.setAttribute('aria-label', 'The shape 1 + β P₂(cos θ) for β = ' + number(beta) + (view ? '. The arrow keys turn it.' : ''));
      if (view) view.shape(beta);
    }

    // The numbers under the slider move it there.
    function glide(to) {
      var from = Number(slider.value), begin = performance.now();
      cancelAnimationFrame(gliding);
      function step(now) {
        var t = STILL.matches ? 1 : clamp((now - begin) / 500, 0, 1);
        slider.value = from + (to - from) * easeOut(t);
        show();
        if (t < 1) gliding = requestAnimationFrame(step);
      }
      step(begin);
    }
    slider.addEventListener('input', function () { cancelAnimationFrame(gliding); show(); });
    root.querySelectorAll('[data-beta]').forEach(function (button) {
      button.addEventListener('click', function () { glide(Number(button.getAttribute('data-beta'))); });
    });

    function flat() { root.classList.add('is-flat'); }
    function open() {
      load().then(function (T) {
        view = solid(T, root, stage);
        clearTimeout(slow);
        show();
        root.classList.add('is-3d');
        if (root.classList.contains('is-flat')) { root.classList.remove('is-flat'); view.settle(); } else if (seen) view.play();
      }).catch(function () { view = null; clearTimeout(slow); flat(); });
    }

    show();
    if (!window.WebGL2RenderingContext) { flat(); return; }
    if (!window.IntersectionObserver) { seen = true; open(); return; }
    var near = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { near.disconnect(); open(); }
    }, { rootMargin: '700px 0px' });
    var inside = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      inside.disconnect();
      seen = true;
      if (view) view.play(); else slow = setTimeout(flat, 1500);  // a slow connection gets the flat drawing first
    }, { threshold: 0.4 });
    near.observe(stage);
    inside.observe(stage);
  }

  // The 3D view. x is the light's polarization, z the direction the light comes from.
  function solid(T, root, stage) {
    var ROWS = 128, COLS = 96, DISTANCE = 24, AXIS = 3.45, BEAM = 3.2;
    var renderer = new T.WebGLRenderer({ antialias: true, alpha: true });  // throws where 3D graphics are missing
    var scene = new T.Scene(), camera = new T.PerspectiveCamera(20, 1, 10, 40);
    var tilt = new T.Group(), turn = new T.Group(), electrons = new T.Group(), lines = new T.Group();
    var yaw = START.yaw, pitch = START.pitch, spin = 0, queued = 0, coasting = 0, playing = 0, intro = 0;
    var width = 0, height = 0, unit = 1, wave, spot = new T.Vector3();
    var labels = [
      { el: root.querySelector('[data-at="polarization"]'), at: [AXIS, 0, 0] },
      { el: root.querySelector('[data-at="light"]'), at: [0, 0, BEAM] }
    ];

    camera.position.z = DISTANCE;
    scene.add(tilt); tilt.add(turn); turn.add(electrons); turn.add(lines);
    scene.add(new T.HemisphereLight(0xffffff, 0xd8bfb8, 2.4));
    var lamp = new T.DirectionalLight(0xffffff, 1.5);
    lamp.position.set(-3, 6, 7);
    scene.add(lamp);

    /* The surface: a grid in θ (from one end of the axis to the other) and φ (around it). */
    var count = (ROWS + 1) * (COLS + 1), index = [], i, j, k;
    var place = new Float32Array(count * 3), facing = new Float32Array(count * 3), tint = new Float32Array(count * 3), angle = new Float32Array(count * 2);
    for (i = 0; i <= ROWS; i++) for (j = 0; j <= COLS; j++) {
      k = i * (COLS + 1) + j;
      angle[2 * k] = 12 * i / ROWS;        // counts steps of 15°, for the fine lines
      angle[2 * k + 1] = 24 * j / COLS;
      if (i < ROWS && j < COLS) index.push(k, k + COLS + 1, k + COLS + 2, k, k + COLS + 2, k + 1);
    }
    var surface = new T.BufferGeometry();
    surface.setIndex(index);
    surface.setAttribute('position', new T.BufferAttribute(place, 3));
    surface.setAttribute('normal', new T.BufferAttribute(facing, 3));
    surface.setAttribute('color', new T.BufferAttribute(tint, 3));
    surface.setAttribute('angle', new T.BufferAttribute(angle, 2));

    // A stronger colour means more electrons: six even steps from r = 0 to 3 times the average.
    var styles = window.getComputedStyle(root);                           // every colour comes from _sass/_colours.scss
    function tone(name) { return new T.Color(styles.getPropertyValue(name).trim()); }
    var ramp, mixed = new T.Color(), shown = 0;
    var mark = new T.MeshBasicMaterial(), soft = new T.MeshBasicMaterial(), white = new T.MeshBasicMaterial();
    function readColours() {
      ramp = [1, 2, 3, 4, 5, 6].map(function (n) { return tone('--heat-' + n); });
      mark.color = tone('--fig-mark'); soft.color = tone('--on-field-soft'); white.color = tone('--on-field');
    }
    readColours();
    new MutationObserver(function () { readColours(); shape(shown); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });   // the sun button

    var skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 });
    skin.onBeforeCompile = function (shader) {
      shader.vertexShader = 'attribute vec2 angle;\nvarying vec2 vAngle;\n' + shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAngle = angle;');
      shader.fragmentShader = 'varying vec2 vAngle;\n' +
        'float fine(float x) { float w = fwidth(x); return (1.0 - smoothstep(0.5 * w, 1.5 * w, abs(fract(x - 0.5) - 0.5))) * (1.0 - smoothstep(0.12, 0.4, w)); }\n' +
        shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' +
        'diffuseColor.rgb *= 1.0 - 0.34 * max(fine(vAngle.x), fine(vAngle.y));');
    };
    var body = new T.Mesh(surface, skin);
    body.frustumCulled = false;
    electrons.add(body);

    function shape(beta) {
      var n = 0;
      shown = beta;
      for (var i = 0; i <= ROWS; i++) {
        var theta = Math.PI * i / ROWS, c = Math.cos(theta), s = Math.sin(theta);
        var r = signal(beta, theta), slope = -3 * beta * c * s;                 // r and dr/dθ
        var x = r * c + slope * s, out = r * s - slope * c, size = Math.hypot(x, out);  // which way the surface faces
        if (size < 1e-9) { x = c; out = s; size = 1; }
        var step = clamp(r / 3 * 5, 0, 4.999), low = Math.floor(step);
        mixed.copy(ramp[low]).lerp(ramp[low + 1], step - low);
        for (var j = 0; j <= COLS; j++, n += 3) {
          var phi = 2 * Math.PI * j / COLS, cy = Math.cos(phi), cz = Math.sin(phi);
          place[n] = r * c; place[n + 1] = r * s * cy; place[n + 2] = r * s * cz;
          facing[n] = x / size; facing[n + 1] = out / size * cy; facing[n + 2] = out / size * cz;
          tint[n] = mixed.r; tint[n + 1] = mixed.g; tint[n + 2] = mixed.b;
        }
      }
      surface.attributes.position.needsUpdate = surface.attributes.normal.needsUpdate = surface.attributes.color.needsUpdate = true;
      ask();
    }

    /* Rings, axis and light. Their thickness is set in pixels, so they are drawn again when the size changes. */
    var path = new T.Curve();
    path.getPoint = function (t, target) {
      var ends = clamp(t / 0.12, 0, 1) * clamp((1 - t) / 0.3, 0, 1);
      return (target || new T.Vector3()).set(0.3 * ends * Math.sin(2 * Math.PI * 5 * t), 0, BEAM * (1 - t));
    };
    function part(group, geometry, material, x, z) {
      var mesh = new T.Mesh(geometry, material);
      mesh.position.set(x || 0, 0, z || 0);
      group.add(mesh);
      return mesh;
    }
    function drawLines() {
      [lines, electrons].forEach(function (group) {
        group.children.slice().forEach(function (mesh) { if (mesh !== body) { group.remove(mesh); mesh.geometry.dispose(); } });
      });
      var px = 1 / unit, side;
      for (side = -1; side <= 1; side += 2) {
        part(electrons, new T.TorusGeometry(Math.sin(MAGIC), 1.7 * px, 12, 120).rotateY(Math.PI / 2), mark, side * Math.cos(MAGIC));
        part(lines, new T.ConeGeometry(4.5 * px, 12 * px, 20).rotateZ(-side * Math.PI / 2), soft, side * (AXIS - 6 * px));
      }
      part(lines, new T.CylinderGeometry(px, px, 2 * AXIS - 12 * px, 10).rotateZ(Math.PI / 2), soft);
      part(lines, new T.SphereGeometry(3.5 * px, 20, 14), white);
      wave = part(lines, new T.TubeGeometry(path, 220, 1.1 * px, 8), white);
      stepIntro();
    }

    function fit() {
      width = stage.clientWidth; height = stage.clientHeight;
      if (!width || !height) return;
      unit = Math.min(width / 7, (height - 30) / 4.35, 130);    // pixels for one average
      camera.fov = 2 * Math.atan(height / unit / 2 / DISTANCE) * 180 / Math.PI;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      labels.forEach(function (label) { label.w = label.el.offsetWidth; label.h = label.el.offsetHeight; });
      drawLines();
      ask();
    }

    function onScreen(x, y, z) {
      spot.set(x, y, z).applyMatrix4(turn.matrixWorld).project(camera);
      return [(spot.x + 1) * width / 2, (1 - spot.y) * height / 2, spot.z];  // z: smaller is nearer
    }
    // Names sit beside the ends of their lines, clear of the shape. A name goes when its end is hidden or points at the reader.
    function placeLabels() {
      var centre = onScreen(0, 0, 0), skinned = [], drawn, taken = null, i, j, k, t;
      for (i = 0; i <= ROWS; i += 2) for (j = 0; j < COLS; j += 3) {
        k = 3 * (i * (COLS + 1) + j);
        skinned.push(onScreen(place[k], place[k + 1], place[k + 2]));
      }
      drawn = skinned.slice();
      for (t = 0; t <= 1; t += 0.05) drawn.push(onScreen(0, 0, BEAM * t), onScreen(AXIS * (2 * t - 1), 0, 0));
      labels.forEach(function (label) {
        var end = onScreen.apply(null, label.at), down = end[1] >= centre[1];
        var x = clamp(end[0], label.w / 2 + 10, width - label.w / 2 - 10), edge = end[1];
        drawn.forEach(function (p) { if (Math.abs(p[0] - x) < label.w / 2 + 8) edge = down ? Math.max(edge, p[1]) : Math.min(edge, p[1]); });
        var y = edge + (down ? 1 : -1) * (label.h / 2 + 8);
        var hidden = skinned.some(function (p) { return p[2] < end[2] && Math.hypot(p[0] - end[0], p[1] - end[1]) < 0.25 * unit; });
        var clear = !hidden && Math.abs(edge - end[1]) < 1.1 * unit && y > 34 + label.h / 2 && y < height - label.h / 2 - 6;
        if (clear && taken && Math.abs(taken[0] - x) < taken[2] + label.w / 2 + 8 && Math.abs(taken[1] - y) < label.h) clear = false;
        if (clear) taken = [x, y, label.w / 2];
        label.el.style.transform = 'translate(' + (x - label.w / 2).toFixed(1) + 'px,' + (y - label.h / 2).toFixed(1) + 'px)';
        label.el.style.opacity = clear && intro === 1 ? 1 : 0;
      });
    }

    function draw() {
      queued = 0;
      tilt.rotation.x = pitch;
      turn.rotation.y = yaw;
      renderer.render(scene, camera);
      placeLabels();
    }
    function ask() { if (!queued) queued = requestAnimationFrame(draw); }

    /* Once, when the figure is first seen: the light arrives, then the electrons leave. */
    function stepIntro() {
      var light = clamp(intro / 0.42, 0, 1), out = easeOut(clamp((intro - 0.36) / 0.64, 0, 1));
      wave.geometry.setDrawRange(0, 3 * Math.round(wave.geometry.index.count * light / 3));
      electrons.visible = out > 0;
      electrons.scale.setScalar(Math.max(out, 0.001));
    }
    function settle() { cancelAnimationFrame(playing); intro = 1; stepIntro(); ask(); }
    function play() {
      if (STILL.matches || intro) { settle(); return; }
      var begin = performance.now();
      (function step(now) {
        intro = clamp((now - begin) / 1900, 0.001, 1);
        yaw = START.yaw - 0.5 * (1 - easeOut(intro));
        stepIntro(); ask();
        if (intro < 1) playing = requestAnimationFrame(step);
      })(begin);
    }

    /* Turning by finger, mouse or arrow keys */
    var held = null;
    function turned() { root.classList.add('was-turned'); if (intro < 1) settle(); }
    stage.addEventListener('pointerdown', function (event) {
      if (event.button || held) return;
      cancelAnimationFrame(coasting);
      held = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp };
      spin = 0;
      stage.setPointerCapture(event.pointerId);
    });
    stage.addEventListener('pointermove', function (event) {
      if (!held || event.pointerId !== held.id) return;
      var dx = event.clientX - held.x, dy = event.clientY - held.y, dt = Math.max(1, event.timeStamp - held.time);
      if (!dx && !dy) return;
      yaw += 0.008 * dx;
      pitch = clamp(pitch + 0.008 * dy, -LEAN, LEAN);
      spin = 0.7 * 0.008 * dx / dt + 0.3 * spin;
      held.x = event.clientX; held.y = event.clientY; held.time = event.timeStamp;
      turned(); ask();
    });
    function letGo(event) {
      if (!held || event.pointerId !== held.id) return;
      var fresh = event.type === 'pointerup' && event.timeStamp - held.time < 90;
      held = null;
      if (!fresh || STILL.matches || Math.abs(spin) < 2e-4) return;
      var last = performance.now();
      (function coast(now) {
        var dt = Math.min(40, now - last); last = now;
        yaw += spin * dt;
        spin *= Math.exp(-dt / 220);
        ask();
        if (Math.abs(spin) > 2e-5) coasting = requestAnimationFrame(coast);
      })(last);
    }
    stage.addEventListener('pointerup', letGo);
    stage.addEventListener('pointercancel', letGo);
    stage.tabIndex = 0;
    stage.addEventListener('keydown', function (event) {
      var moves = { ArrowLeft: [-0.17, 0], ArrowRight: [0.17, 0], ArrowUp: [0, -0.13], ArrowDown: [0, 0.13] }, move = moves[event.key];
      if (event.altKey || event.ctrlKey || event.metaKey || (!move && event.key !== 'Home')) return;
      event.preventDefault();
      cancelAnimationFrame(coasting);
      if (move) { yaw += move[0]; pitch = clamp(pitch + move[1], -LEAN, LEAN); } else { yaw = START.yaw; pitch = START.pitch; }
      turned(); ask();
    });

    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.domElement.addEventListener('webglcontextlost', function (event) { event.preventDefault(); root.classList.remove('is-3d'); root.classList.add('is-flat'); });
    renderer.domElement.addEventListener('webglcontextrestored', function () { root.classList.remove('is-flat'); root.classList.add('is-3d'); ask(); });
    stage.insertBefore(renderer.domElement, stage.firstChild);
    fit();
    if (window.ResizeObserver) new ResizeObserver(fit).observe(stage); else window.addEventListener('resize', fit);

    return { shape: shape, play: play, settle: settle };
  }

  document.querySelectorAll('.beta-figure').forEach(start);
})();
