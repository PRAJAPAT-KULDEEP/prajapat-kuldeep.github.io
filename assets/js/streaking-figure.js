/* The streaking figure: the attosecond streaking trace p(τ) = p₀ − A(τ + t_S) as a ridge you can turn.
   The surface is a strong-field calculation, done once in the reader's browser.
   Three.js (three-beta-figure.min.js) is shared with the β figure and fetched only when a figure comes near the screen.
   Without 3D graphics the flat drawing appears instead and still follows the slider. */
(function () {
  'use strict';

  var LIBRARY = document.currentScript.getAttribute('data-library');
  var STILL = window.matchMedia('(prefers-reduced-motion: reduce)');
  var START = { yaw: 0.5, pitch: 0.72 }, ABOVE = { yaw: 0, pitch: Math.PI / 2 };   // views, in radians
  var loading = null;

  /* The physics, in atomic units. AS and EV are attoseconds and electronvolts in one atomic unit.
     The settings are close to the C₆₀ experiment of Biswas et al., Sci. Adv. 11, eads0494 (2025); change them here. */
  var AS = 24.188843, EV = 27.211386;
  var OMEGA = 45.563353 / 800;                                // laser: 800 nm
  var FIELD = Math.sqrt(4e12 / 3.5094476e16);                 // laser: 4 × 10¹² W/cm²
  var LASER = 5000 / AS;                                      // laser: 5 fs long (full width at half maximum)
  var PULSE = 300 / AS / (2 * Math.sqrt(Math.LN2));           // XUV pulse: 300 as long (full width at half maximum)
  var HOME = 20, ENERGY = HOME / EV, P0 = Math.sqrt(2 * ENERGY);   // electron without the laser: 20 eV
  var CYCLE = 2 * Math.PI / OMEGA * AS;                       // one laser cycle, in as

  function potential(t) {                                     // the laser's vector potential A(t)
    return -FIELD / OMEGA * Math.exp(-2 * Math.LN2 * t * t / (LASER * LASER)) * Math.sin(OMEGA * t);
  }
  function crest(time) {                                      // electron energy in eV; time = τ + t_S in as
    var p = P0 - potential(time / AS);
    return p * p / 2 * EV;
  }

  /* Strong-field approximation: how many electrons arrive with each energy, for pulse delays from −END to END.
     Each is the sum over all moments at which the XUV pulse can free the electron. */
  var LOW = 6, HIGH = 36, MIDDLE = (LOW + HIGH) / 2, ROWS = 90, STEP = 20, END = 2320, LAST = 2 * END / STEP;
  var calculated = null;                                      // shared by the figure and the scroll story
  function calculate() {
    if (calculated) return calculated;
    var reach = Math.ceil(4.2 * PULSE * AS / STEP), size = LAST + 2 * reach + 1, du = STEP / AS;
    var sum1 = new Float64Array(size), sum2 = new Float64Array(size), a = new Float64Array(size), weight = [], total = 0, i, m, n;
    for (n = 0; n < size; n++) {
      a[n] = potential((n - reach) * du - END / AS);
      if (n) {
        sum1[n] = sum1[n - 1] + du * (a[n] + a[n - 1]) / 2;
        sum2[n] = sum2[n - 1] + du * (a[n] * a[n] + a[n - 1] * a[n - 1]) / 4;
      }
    }
    for (m = -reach; m <= reach; m++) { weight.push(Math.exp(-Math.pow(m * du / PULSE, 2) / 2)); total += weight[m + reach]; }
    var yields = new Float32Array((LAST + 1) * (ROWS + 1)), top = new Float32Array(LAST + 1);
    for (n = 0; n <= LAST; n++) for (i = 0; i <= ROWS; i++) {
      var p = Math.sqrt(2 * (LOW + (HIGH - LOW) * i / ROWS) / EV), c = n + reach, re = 0, im = 0;
      for (m = -reach; m <= reach; m++) {
        var phase = (p * p / 2 - ENERGY) * m * du + p * (sum1[c + m] - sum1[c]) + sum2[c + m] - sum2[c];
        re += weight[m + reach] * Math.cos(phase);
        im += weight[m + reach] * Math.sin(phase);
      }
      var y = (re * re + im * im) / (total * total);
      yields[n * (ROWS + 1) + i] = y;
      if (y > top[n]) top[n] = y;
    }
    return (calculated = { yields: yields, top: top });
  }

  function clamp(x, low, high) { return Math.min(high, Math.max(low, x)); }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function signed(x, digits) { var s = Math.abs(x).toFixed(digits); return (Number(s) === 0 ? '' : x < 0 ? '−' : '+') + s; }
  function plain(x) { return String(x).replace('-', '−'); }

  /* The flat drawing: 1 fs is 160 wide, 10 eV is 118 high. */
  function flatPath(delay) {
    var d = '', t;
    for (t = -2200; t <= 2200; t += 40) d += (d ? 'L' : 'M') + (0.16 * t).toFixed(1) + ' ' + (11.8 * (MIDDLE - crest(t + delay))).toFixed(1);
    return d;
  }

  function load() {
    loading = loading || new Promise(function (done, failed) {
      if (window.KPThree) { done(window.KPThree); return; }
      var script = document.querySelector('script[src="' + LIBRARY + '"]'), fresh = !script;
      if (fresh) { script = document.createElement('script'); script.src = LIBRARY; }
      script.addEventListener('load', function () { done(window.KPThree); });
      script.addEventListener('error', failed);
      if (fresh) document.head.appendChild(script);
    });
    return loading;
  }

  function start(root) {
    var stage = root.querySelector('.streaking-figure__stage');
    var slider = root.querySelector('input[type="range"]');
    var value = root.querySelector('output');
    var share = root.querySelector('[data-show="share"]');
    var shift = root.querySelector('[data-show="shift"]');
    var moved = root.querySelector('.streaking-figure__moved');
    var band = root.querySelector('.streaking-figure__band');
    var view = null, gliding = 0, seen = false, slow = 0, aim = Number(slider.value);

    function show() {
      var delay = Number(slider.value), way = delay > 0 ? ' later' : ' earlier';
      var part = (Math.abs(delay) / CYCLE * 100).toFixed(1), gain = signed(crest(delay) - HOME, 1);
      value.textContent = plain(delay) + ' as';
      share.textContent = part;
      shift.textContent = gain;
      moved.textContent = delay ? Math.abs(delay) + ' as' + way : '';
      moved.hidden = !delay;
      band.setAttribute('d', flatPath(delay));
      slider.style.setProperty('--at', (delay + 300) / 600);
      slider.setAttribute('aria-valuetext', (delay ? Math.abs(delay) + ' attoseconds' + way : 'no delay') + ': ' + part + ' percent of a laser cycle, ' + gain + ' electronvolts at zero pulse delay');
      stage.setAttribute('aria-label', 'Streaking trace for a delay of ' + plain(delay) + ' as' + (view ? '. The arrow keys turn it.' : ''));
      if (view) view.shape(delay);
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
    function takeOver() { cancelAnimationFrame(gliding); aim = null; if (view) view.settle(); }
    slider.addEventListener('input', function () { takeOver(); show(); });
    root.querySelectorAll('[data-delay]').forEach(function (button) {
      button.addEventListener('click', function () { takeOver(); glide(Number(button.getAttribute('data-delay'))); });
    });

    function flat() { root.classList.add('is-flat'); }
    function open() {
      load().then(function (T) {
        view = solid(T, root, stage, function (part) { if (aim !== null) { slider.value = aim * part; show(); } });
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

  // The 3D view. x is the pulse delay τ, y the number of electrons, −z their energy.
  // The scroll story uses it too, without the buttons and the turning.
  function solid(T, root, stage, onIntro) {
    var COLS = 200, FS = 1.3, EVS = 1 / 8.3, TALL = 1.25, DISTANCE = 18, WIDE = 2 * FS, DEEP = (HIGH - LOW) / 2 * EVS;
    var renderer = new T.WebGLRenderer({ antialias: true, alpha: true });  // throws where 3D graphics are missing
    var scene = new T.Scene(), camera = new T.PerspectiveCamera(20, 1, 6, 32);
    var tilt = new T.Group(), turn = new T.Group(), traces = new T.Group();
    var yaw = START.yaw, pitch = START.pitch, spin = 0, queued = 0, coasting = 0, playing = 0, looking = 0, intro = 0, delay = 0, until = Infinity;
    var width = 0, height = 0, unit = 1, spot = new T.Vector3(), trace = calculate();
    var above = root.querySelector('.streaking-figure__above'), hint = root.querySelector('.streaking-figure__hint');

    camera.position.z = DISTANCE;
    scene.add(tilt); tilt.add(turn); turn.add(traces);
    turn.position.y = -0.12;
    scene.add(new T.HemisphereLight(0xffffff, 0xd8bfb8, 2.4));
    var lamp = new T.DirectionalLight(0xffffff, 1.5);
    lamp.position.set(-3, 6, 7);
    scene.add(lamp);

    /* The surface: a grid in pulse delay and energy, lifted by the number of electrons. */
    var count = (COLS + 1) * (ROWS + 1), index = [], i, j, k;
    var place = new Float32Array(count * 3), facing = new Float32Array(count * 3), tint = new Float32Array(count * 3), ruler = new Float32Array(count * 2);
    for (j = 0; j <= COLS; j++) for (i = 0; i <= ROWS; i++) {
      k = j * (ROWS + 1) + i;
      place[3 * k] = WIDE * (2 * j / COLS - 1);
      place[3 * k + 2] = DEEP * (1 - 2 * i / ROWS);
      ruler[2 * k] = 4 * j / COLS - 2;                                   // fs
      ruler[2 * k + 1] = (LOW + (HIGH - LOW) * i / ROWS) / 10;           // tens of eV
      if (j < COLS && i < ROWS) index.push(k, k + ROWS + 1, k + ROWS + 2, k, k + ROWS + 2, k + 1);
    }
    var surface = new T.BufferGeometry();
    surface.setIndex(index);
    surface.setAttribute('position', new T.BufferAttribute(place, 3));
    surface.setAttribute('normal', new T.BufferAttribute(facing, 3));
    surface.setAttribute('color', new T.BufferAttribute(tint, 3));
    surface.setAttribute('ruler', new T.BufferAttribute(ruler, 2));

    // A stronger colour means more electrons: six even steps.
    var styles = window.getComputedStyle(root);                           // every colour comes from _sass/_colours.scss
    function tone(name) { return new T.Color(styles.getPropertyValue(name).trim()); }
    var ramp, mixed = new T.Color();
    var white = new T.MeshBasicMaterial(), dark = new T.MeshBasicMaterial(), edge = new T.MeshBasicMaterial({ side: 1 });   // 1: only the far side is drawn, so it shows as a rim
    function readColours() {
      ramp = [1, 2, 3, 4, 5, 6].map(function (n) { return tone('--heat-' + n); });
      white.color = tone('--fig-mark'); dark.color = tone('--trace-moved'); edge.color = tone('--fig-field');
    }
    readColours();
    new MutationObserver(function () { readColours(); shape(delay); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });   // the sun button

    // Fine lines on the surface: strong ones every 1 fs and 10 eV, faint ones at quarters of that
    var skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
    skin.onBeforeCompile = function (shader) {
      shader.vertexShader = 'attribute vec2 ruler;\nvarying vec2 vRuler;\n' + shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRuler = ruler;');
      shader.fragmentShader = 'varying vec2 vRuler;\n' +
        'float fine(float x) { float w = fwidth(x); return (1.0 - smoothstep(0.5 * w, 1.5 * w, abs(fract(x - 0.5) - 0.5))) * (1.0 - smoothstep(0.12, 0.4, w)); }\n' +
        shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' +
        'diffuseColor.rgb *= 1.0 - max(0.5 * max(fine(vRuler.x), fine(vRuler.y)), 0.2 * max(fine(vRuler.x * 4.0), fine(vRuler.y * 4.0)));');
    };
    var body = new T.Mesh(surface, skin);
    body.frustumCulled = false;
    turn.add(body);

    // In the scroll story the surface grows from left to right, up to the pulse delay `until`.
    function grown(tau) { return until < 2200 ? smooth((until + 190 - tau) / 380) : 1; }
    function shape(newDelay, newUntil) {
      delay = newDelay;
      if (newUntil !== undefined) until = newUntil;
      var rows = ROWS + 1, j, i, k;
      for (j = 0; j <= COLS; j++) {
        var part = grown(4000 * j / COLS - 2000);
        var at = clamp((4000 * j / COLS - 2000 + delay + END) / STEP, 0, LAST - 1e-3), n = Math.floor(at), f = at - n;
        for (i = 0; i < rows; i++) {
          k = 3 * (j * rows + i);
          var y = part * (trace.yields[n * rows + i] * (1 - f) + trace.yields[(n + 1) * rows + i] * f);
          var step = clamp(5 * y, 0, 4.999), low = Math.floor(step);
          mixed.copy(ramp[low]).lerp(ramp[low + 1], step - low);
          place[k + 1] = TALL * y;
          tint[k] = mixed.r; tint[k + 1] = mixed.g; tint[k + 2] = mixed.b;
        }
      }
      for (j = 0; j <= COLS; j++) for (i = 0; i < rows; i++) {           // which way the surface faces, from its neighbours
        k = 3 * (j * rows + i);
        var l = j ? k - 3 * rows : k, r = j < COLS ? k + 3 * rows : k, d = i ? k - 3 : k, u = i < ROWS ? k + 3 : k;
        var sx = (place[r + 1] - place[l + 1]) / (place[r] - place[l]), sz = (place[u + 1] - place[d + 1]) / (place[u + 2] - place[d + 2]), s = Math.hypot(sx, 1, sz);
        facing[k] = -sx / s; facing[k + 1] = 1 / s; facing[k + 2] = -sz / s;
      }
      surface.attributes.position.needsUpdate = surface.attributes.normal.needsUpdate = surface.attributes.color.needsUpdate = true;
      drawTraces();
      ask();
    }

    /* The two traces: the delayed one is a thin line on the ridge, the one without delay floats beside it with a rim around it.
       The bar between them is the delay itself, read at the energy the electron has without the laser. */
    function crown(time) {                                               // height of the ridge there
      var at = clamp((time + END) / STEP, 0, LAST - 1e-3), n = Math.floor(at);
      return TALL * (trace.top[n] * (n + 1 - at) + trace.top[n + 1] * (at - n));
    }
    function ground(tau, energy) {                                       // height of the drawn surface under a point
      var n = Math.round(clamp((tau + delay + END) / STEP, 0, LAST)), at = clamp((energy - LOW) / (HIGH - LOW) * ROWS, 0, ROWS - 1e-3), i = Math.floor(at), f = at - i;
      return TALL * (trace.yields[n * (ROWS + 1) + i] * (1 - f) + trace.yields[n * (ROWS + 1) + i + 1] * f);
    }
    function line(delayed, lift) {
      var path = new T.Curve();
      path.getPoint = function (t, target) {
        var tau = (Math.min(until, 2000) + 2000) * t - 2000, energy = crest(tau + delayed);
        return (target || new T.Vector3()).set(FS * tau / 1000, Math.max(crown(tau + delayed), ground(tau, energy)) * grown(tau) + lift, (MIDDLE - energy) * EVS);
      };
      return path;
    }
    function add(group, geometry, material, x, y, z) {
      var mesh = new T.Mesh(geometry, material);
      mesh.position.set(x || 0, y || 0, z || 0);
      group.add(mesh);
    }
    function drawTraces() {
      if (!width) return;
      traces.children.slice().forEach(function (mesh) { traces.remove(mesh); mesh.geometry.dispose(); });
      if (until < -1950) return;
      var px = 1 / unit, x = -FS * delay / 1000, y = crown(0) + 1.4 * px, z = (MIDDLE - HOME) * EVS;
      add(traces, new T.TubeGeometry(line(0, 3 * px), 160, 1.3 * px, 8), white);
      add(traces, new T.TubeGeometry(line(0, 3 * px), 160, 2.7 * px, 8), edge);
      if (grown(0) === 1) {
        add(traces, new T.SphereGeometry(4 * px, 18, 12), white, 0, crown(0) + 3 * px, z);
        add(traces, new T.SphereGeometry(5.6 * px, 18, 12), edge, 0, crown(0) + 3 * px, z);
      }
      if (!delay) return;
      add(traces, new T.TubeGeometry(line(delay, 1.4 * px), 160, 1.2 * px, 8), dark);
      add(traces, new T.CylinderGeometry(1.4 * px, 1.4 * px, Math.abs(x), 8).rotateZ(Math.PI / 2), white, x / 2, y, z);
      add(traces, new T.CylinderGeometry(2.8 * px, 2.8 * px, Math.abs(x), 8).rotateZ(Math.PI / 2), edge, x / 2, y, z);
      add(traces, new T.SphereGeometry(4 * px, 18, 12), dark, x, y, z);
    }

    /* Numbers and names along the two near edges */
    var labels = [];
    function label(text, x, z, name) {                                    // without x, it belongs to the energy scale
      var el = document.createElement('span');
      el.className = 'streaking-figure__label' + (name ? ' streaking-figure__name' : '');
      el.setAttribute('aria-hidden', 'true');
      el.textContent = text;
      stage.appendChild(el);
      labels.push({ el: el, at: [x || 0, 0, z], scale: x === null });
    }
    label('Pulse delay τ', 0, DEEP, true);
    label('Energy', null, -DEEP - 0.32, true);
    [-2, -1, 0, 1, 2].forEach(function (t) { label(plain(t) + (t === 2 ? ' fs' : ''), FS * t, DEEP + 0.36); });
    [10, 20, 30].forEach(function (e) { label(e + (e === 30 ? ' eV' : ''), null, (MIDDLE - e) * EVS); });
    function placeLabels() {
      var side = yaw < 0.1 && pitch < 1.4 ? 1 : -1;
      var taken = [above, hint].filter(Boolean).map(function (el) { return [el.offsetLeft + el.offsetWidth / 2, el.offsetTop + el.offsetHeight / 2, el.offsetWidth / 2, 12]; });
      labels.forEach(function (label) {
        spot.set(label.scale ? side * (WIDE + 0.14) : label.at[0], label.at[1], label.at[2]).applyMatrix4(turn.matrixWorld).project(camera);
        var x = (spot.x + 1) * width / 2 + (label.scale ? side * label.w / 2 : 0), y = (1 - spot.y) * height / 2;
        x = clamp(x, label.w / 2 + 8, width - label.w / 2 - 8);
        var clear = y > 30 + label.h / 2 && y < height - label.h / 2 - 4 && !taken.some(function (t) {
          return Math.abs(t[0] - x) < t[2] + label.w / 2 + 4 && Math.abs(t[1] - y) < t[3] + label.h / 2 + 1;
        });
        if (clear) taken.push([x, y, label.w / 2, label.h / 2]);
        label.el.style.transform = 'translate(' + (x - label.w / 2).toFixed(1) + 'px,' + (y - label.h / 2).toFixed(1) + 'px)';
        label.el.style.opacity = clear ? 1 : 0;
      });
    }

    function fit() {
      width = stage.clientWidth; height = stage.clientHeight;
      if (!width || !height) return;
      unit = Math.min(width / 8.1, (height - 64) / 5, 125);              // pixels for one length unit
      camera.fov = 2 * Math.atan(height / unit / 2 / DISTANCE) * 180 / Math.PI;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      labels.forEach(function (label) { label.w = label.el.offsetWidth; label.h = label.el.offsetHeight; });
      labels[0].at[2] = DEEP + 0.36 + 2 * labels[0].h / unit;            // the two names stay a line of text away from the numbers
      labels[1].at[1] = 18 / unit;
      drawTraces();
      ask();
    }

    // Steps back just enough to keep all four corners in the frame.
    function stepBack() {
      var most = 1, a, b;
      camera.zoom = 1;
      camera.updateProjectionMatrix();
      turn.updateWorldMatrix(true, false);
      for (a = -1; a <= 1; a += 2) for (b = -1; b <= 1; b += 2) {
        spot.set(a * WIDE, 0, b * DEEP).applyMatrix4(turn.matrixWorld).project(camera);
        most = Math.max(most, Math.abs(spot.y) / (1 - 70 / height), Math.abs(spot.x) / (1 - 40 / width));
      }
      camera.zoom = 1 / most;
      camera.updateProjectionMatrix();
    }

    function draw() {
      var map = smooth((pitch - 1.1) / 0.4);
      queued = 0;
      tilt.rotation.x = pitch;
      turn.rotation.y = yaw;
      turn.position.x = 0.22 * (map + (1 - map) * clamp(yaw / 0.3, -1, 1));   // room for the energies beside the near edge
      turn.scale.y = 1 - 0.97 * smooth((pitch - 1.15) / (Math.PI / 2 - 1.15));   // from above, a flat map that can be read off exactly
      stepBack();
      renderer.render(scene, camera);
      placeLabels();
      if (above) above.textContent = pitch > 1.5 ? 'See in 3D' : 'See from above';
    }
    function ask() { if (!queued) queued = requestAnimationFrame(draw); }

    // Turns the figure to a given view.
    function look(to) {
      var from = { yaw: yaw, pitch: pitch }, begin = performance.now();
      cancelAnimationFrame(coasting); cancelAnimationFrame(looking);
      (function step(now) {
        var t = STILL.matches ? 1 : smooth((now - begin) / 700);
        yaw = from.yaw + (to.yaw - from.yaw) * t;
        pitch = from.pitch + (to.pitch - from.pitch) * t;
        ask();
        if (t < 1) looking = requestAnimationFrame(step);
      })(begin);
    }

    /* Once, when the figure is first seen: the usual map from above, then the ridge, then the delay. */
    function settle() {
      if (intro === 1) return;
      cancelAnimationFrame(playing);
      intro = 1; yaw = START.yaw; pitch = START.pitch;
      onIntro(1);
      ask();
    }
    function play() {
      if (intro) return;
      if (STILL.matches) { settle(); return; }
      var begin = performance.now();
      (function step(now) {
        intro = clamp((now - begin) / 2800, 0.001, 1);
        var t = smooth((intro - 0.18) / 0.45);
        yaw = ABOVE.yaw + (START.yaw - ABOVE.yaw) * t;
        pitch = ABOVE.pitch + (START.pitch - ABOVE.pitch) * t;
        onIntro(smooth((intro - 0.6) / 0.4));
        ask();
        if (intro < 1) playing = requestAnimationFrame(step);
      })(begin);
    }

    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.domElement.addEventListener('webglcontextlost', function (event) { event.preventDefault(); root.classList.remove('is-3d'); root.classList.add('is-flat'); });
    renderer.domElement.addEventListener('webglcontextrestored', function () { root.classList.remove('is-flat'); root.classList.add('is-3d'); ask(); });
    stage.insertBefore(renderer.domElement, stage.firstChild);
    fit();
    if (window.ResizeObserver) new ResizeObserver(fit).observe(stage); else window.addEventListener('resize', fit);
    if (!above) return { shape: shape };

    /* Turning by finger, mouse or arrow keys */
    var held = null;
    function set(newYaw, newPitch) { yaw = clamp(newYaw, -1, 1.15); pitch = clamp(newPitch, 0.3, Math.PI / 2); }
    function turned() { root.classList.add('was-turned'); cancelAnimationFrame(looking); settle(); }
    above.addEventListener('click', function () { settle(); look(pitch > 1.5 ? START : ABOVE); });
    stage.addEventListener('pointerdown', function (event) {
      if (event.button || held || event.target === above) return;
      cancelAnimationFrame(coasting);
      held = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp };
      spin = 0;
      stage.setPointerCapture(event.pointerId);
    });
    stage.addEventListener('pointermove', function (event) {
      if (!held || event.pointerId !== held.id) return;
      var dx = event.clientX - held.x, dy = event.clientY - held.y, dt = Math.max(1, event.timeStamp - held.time);
      if (!dx && !dy) return;
      turned();
      set(yaw + 0.008 * dx, pitch + 0.008 * dy);
      spin = 0.7 * 0.008 * dx / dt + 0.3 * spin;
      held.x = event.clientX; held.y = event.clientY; held.time = event.timeStamp;
      ask();
    });
    function letGo(event) {
      if (!held || event.pointerId !== held.id) return;
      var fresh = event.type === 'pointerup' && event.timeStamp - held.time < 90;
      held = null;
      if (!fresh || STILL.matches || Math.abs(spin) < 2e-4) return;
      var last = performance.now();
      (function coast(now) {
        var dt = Math.min(40, now - last); last = now;
        set(yaw + spin * dt, pitch);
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
      if (event.target !== stage || event.altKey || event.ctrlKey || event.metaKey || (!move && event.key !== 'Home')) return;
      event.preventDefault();
      cancelAnimationFrame(coasting);
      turned();
      if (move) set(yaw + move[0], pitch + move[1]); else set(START.yaw, START.pitch);
      ask();
    });

    return { shape: shape, play: play, settle: settle };
  }

  document.querySelectorAll('.streaking-figure').forEach(start);

  // For the scroll story: the same surface in another place on the page
  window.KPStreaking = function (stage) { return load().then(function (T) { return solid(T, stage, stage); }); };
})();
