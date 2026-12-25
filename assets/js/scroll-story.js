/* The scroll story of the Research page: attosecond streaking in four scenes.
   The stage stays in place while the page scrolls; the scroll position alone decides what is drawn, so scrolling back plays it backwards.
   Scenes 1 and 2 are drawn here. Scenes 3 and 4 show the surface of the streaking figure (streaking-figure.js).
   Words, colours and the still form for "reduce motion" live in _includes/scroll-story.html and _sass/_scroll-story.scss. */
(function () {
  'use strict';

  var root = document.querySelector('.story');
  if (!root) return;
  var canvas = root.querySelector('.story__cage'), pen = canvas.getContext && canvas.getContext('2d');
  if (!pen || !window.CSS || !window.CSS.supports('(height: 100svh) and (width: 1cqw)') || !window.IntersectionObserver) { root.classList.add('is-still'); return; }

  var MOVING = window.matchMedia('screen and (prefers-reduced-motion: no-preference) and (min-height: 30rem)');   // the same words as in the style sheet
  var stage = root.querySelector('.story__stage'), place = root.querySelector('.story__trace'), bars = root.querySelectorAll('.story__bars i');
  var header = document.querySelector('.masthead'), TAU = Math.PI * 2, LAST = 3.999;

  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function part(t, from, to) { return clamp((t - from) / (to - from), 0, 1); }        // how far t has come between two moments, 0 to 1
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function easeOut(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
  function blend(a, b, t) { return [0, 1, 2].map(function (i) { return Math.round(mix(a[i], b[i], t)); }); }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + clamp(a, 0, 1).toFixed(3) + ')'; }

  /* --- C60: a truncated icosahedron with 60 atoms and 90 bonds, one hexagon facing the reader --- */
  var phi = (1 + Math.sqrt(5)) / 2, atoms = [], bonds = [];
  [[0, 1, 3 * phi], [1, 2 + phi, 2 * phi], [phi, 2, 2 * phi + 1]].forEach(function (seed) {
    for (var s = 0; s < 8; s++) {
      if (seed[0] === 0 && s & 1) continue;
      var v = [s & 1 ? -seed[0] : seed[0], s & 2 ? -seed[1] : seed[1], s & 4 ? -seed[2] : seed[2]];
      for (var c = 0; c < 3; c++) atoms.push([v[c], v[(c + 1) % 3], v[(c + 2) % 3]]);
    }
  });
  atoms.forEach(function (a, i) {
    for (var j = i + 1; j < 60; j++) if (Math.abs(Math.hypot(a[0] - atoms[j][0], a[1] - atoms[j][1], a[2] - atoms[j][2]) - 2) < 0.01) bonds.push([i, j]);
  });
  (function () {
    var q = 1 / Math.sqrt(3), near = atoms.slice().sort(function (a, b) { return b[0] + b[1] + b[2] - a[0] - a[1] - a[2]; })[0];
    var d = (near[0] + near[1] + near[2]) * q, x = near.map(function (n) { return n - d * q; }), l = Math.hypot(x[0], x[1], x[2]), size = Math.hypot(near[0], near[1], near[2]);
    x = x.map(function (n) { return n / l; });
    var y = [q * (x[2] - x[1]), q * (x[0] - x[2]), q * (x[1] - x[0])];
    atoms = atoms.map(function (a) { return [x, y, [q, q, q]].map(function (e) { return (a[0] * e[0] + a[1] * e[1] + a[2] * e[2]) / size; }); });
  }());

  /* --- Colours, from _sass/_colours.scss --- */
  var styles = window.getComputedStyle(root), WINE, INK, SAGE, BUTTER, FAR, NEAR, WHITE, night = false;
  function tone(name) { var hex = styles.getPropertyValue(name).trim(); return /^#[0-9a-f]{6}$/i.test(hex) ? [1, 3, 5].map(function (i) { return parseInt(hex.substr(i, 2), 16); }) : null; }
  function readColours() {
    WINE = tone('--field-label'); INK = tone('--on-field'); SAGE = tone('--sage'); BUTTER = tone('--butter'); FAR = tone('--glow-far'); NEAR = tone('--glow-near'); WHITE = tone('--glow-white');
    night = !!INK && INK[1] > 128;
    return [WINE, INK, SAGE, BUTTER, FAR, NEAR, WHITE].every(Boolean);
  }

  /* --- Sizes: the drawing keeps to the space between the words, the light around it may spread over the whole stage --- */
  var W = 0, H = 0, ratio = 1, box = null, R1 = 0, cage = null, sets = [], floor = null, head = 0, long = 1;
  function sheet(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  function measure() {
    var fixed = header && window.getComputedStyle(header).position === 'fixed';
    head = fixed ? Math.round(header.getBoundingClientRect().height) : 0;
    root.style.setProperty('--head', head + 'px');
    var s = stage.getBoundingClientRect(), t = place.getBoundingClientRect();
    if (!s.width || !s.height || !readColours()) return false;
    W = s.width; H = s.height; long = Math.max(1, root.offsetHeight - H); ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
    box = { x: t.left - s.left + t.width / 2, y: t.top - s.top, w: t.width, h: t.height };
    R1 = Math.min(box.h / 3.5, box.w * 0.31, 240);
    cage = sheet(R1 * 2.7 * ratio, R1 * 2.7 * ratio);
    sets = [SAGE, BUTTER].map(function (ground) { return balls(blend(ground, INK, night ? 0.12 : 0.2)); });      // far atoms fade towards the ground they stand on
    floor = light();
    return true;
  }
  function halo(p, x, y, r, c, a, squash) {
    p.save(); p.translate(x, y); p.scale(1, squash || 1);
    var g = p.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, rgba(c, a)); g.addColorStop(0.3, rgba(c, a * 0.52)); g.addColorStop(0.62, rgba(c, a * 0.15)); g.addColorStop(1, rgba(c, 0));
    p.fillStyle = g; p.fillRect(-r, -r, 2 * r, 2 * r); p.restore();
  }
  function balls(deep) {                                       // shiny graphite balls at ten depths
    var size = Math.ceil(R1 * 0.3 * ratio) + 2, tones = [[0, [255, 255, 255]], [0.13, [240, 234, 231]], [0.36, [172, 163, 161]], [0.68, [88, 80, 80]], [1, [28, 23, 24]]], set = [];
    for (var level = 0; level < 10; level++) {
      var c = sheet(size, size), p = c.getContext('2d'), r = size / 2 - 1, t = Math.pow(1 - level / 9, 1.05) * 0.88, g;
      p.translate(size / 2, size / 2); g = p.createRadialGradient(-0.3 * r, -0.36 * r, 0.02 * r, -0.08 * r, -0.1 * r, 1.12 * r);
      tones.forEach(function (s) { g.addColorStop(s[0], rgba(blend(s[1], deep, t), 1)); });
      p.fillStyle = g; p.beginPath(); p.arc(0, 0, r, 0, TAU); p.fill();
      p.globalCompositeOperation = 'source-atop'; g = p.createRadialGradient(0.1 * r, 1.05 * r, 0, 0.1 * r, 1.05 * r, 0.95 * r); g.addColorStop(0, rgba(NEAR, 0.8)); g.addColorStop(1, rgba(WINE, 0)); p.fillStyle = g; p.fillRect(-r, -r, 2 * r, 2 * r);
      set.push(c);
    }
    set.deep = deep; return set;
  }
  function light() {                                           // the light under the cage, 4.4 radii wide
    var s = R1 * 4.4, c = sheet(s * ratio, s * 0.5 * ratio), p = c.getContext('2d'), x = s / 2, y = s * 0.2, k;
    p.scale(ratio, ratio); p.globalCompositeOperation = 'lighter';
    halo(p, x, y, 2.1 * R1, FAR, 0.6, 0.15); halo(p, x, y, 1.2 * R1, WINE, 0.55, 0.22); halo(p, x, y, 0.95 * R1, WINE, 0.6, 0.17); halo(p, x, y, 0.42 * R1, NEAR, 0.8, 0.36);
    for (k = 0; k < 3; k++) {
      var w = (1.62 - 0.24 * k) * R1, h = (0.3 - 0.055 * k) * R1, g = p.createLinearGradient(x - w, 0, x + w, 0);
      g.addColorStop(0, rgba(WINE, 0)); g.addColorStop(0.5, rgba(NEAR, 0.75 - 0.16 * k)); g.addColorStop(1, rgba(WINE, 0));
      p.strokeStyle = g; p.lineWidth = Math.max(0.8, 0.012 * R1); p.beginPath(); p.ellipse(x, y + h, w, h, 0, Math.PI, TAU); p.stroke();
    }
    return c;
  }

  /* --- The pieces of scenes 1 and 2 --- */
  function drawCage(X, Y, R, yaw, flash, set) {
    var p = cage.getContext('2d'), half = cage.width / 2, r = R1 * ratio * (1 + 0.035 * flash), far = 4.4, a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(-0.06), d = Math.sin(-0.06), items = [], g;
    var points = atoms.map(function (q) {
      var x = a * q[0] + b * q[2], y = b * d * q[0] + c * q[1] - a * d * q[2], z = -b * c * q[0] + d * q[1] + a * c * q[2], k = far / (far - z);
      return [half + r * 0.96 * k * x, half - r * 0.96 * k * y, z, k];
    });
    points.forEach(function (q, i) { items.push([q[2], i, -1]); });
    bonds.forEach(function (q) { items.push([(points[q[0]][2] + points[q[1]][2]) / 2 - 0.03, q[0], q[1]]); });
    items.sort(function (q, s) { return q[0] - s[0]; });
    p.globalCompositeOperation = 'source-over'; p.clearRect(0, 0, cage.width, cage.height);
    items.forEach(function (it) {
      var m = points[it[1]], near = (it[0] + 1) / 2;
      if (it[2] < 0) { var size = 2 * r * 0.112 * m[3]; p.drawImage(set[clamp(Math.round(near * 9), 0, 9)], m[0] - size / 2, m[1] - size / 2, size, size); return; }
      var n = points[it[2]], w = r * 0.05 * (m[3] + n[3]) / 2, x = n[0] - m[0], y = n[1] - m[1], l = Math.hypot(x, y) || 1, nx = -y / l, ny = x / l; if (ny > 0) { nx = -nx; ny = -ny; }
      [[1, 0, [30, 24, 25]], [0.7, 0.1, [96, 88, 88]], [0.24, 0.2, [226, 218, 214]]].forEach(function (layer) {
        p.strokeStyle = rgba(blend(layer[2], set.deep, Math.pow(1 - near, 1.05) * 0.9), 1); p.lineWidth = w * layer[0];
        p.beginPath(); p.moveTo(m[0] + nx * w * layer[1], m[1] + ny * w * layer[1]); p.lineTo(n[0] + nx * w * layer[1], n[1] + ny * w * layer[1]); p.stroke();
      });
    });
    p.globalCompositeOperation = 'source-atop';
    [[0, 1.25, 1.15, WINE, 0.6], [1.08, -0.08, 0.72, FAR, 0.42], [-1.1, -0.5, 0.8, FAR, 0.3], [0, 0, 1.3, WHITE, 0.6 * flash]].forEach(function (s) {      // light that falls on the cage
      if (!s[4]) return; g = p.createRadialGradient(half + s[0] * r, half + s[1] * r, 0, half + s[0] * r, half + s[1] * r, s[2] * r); g.addColorStop(0, rgba(s[3], s[4])); g.addColorStop(1, rgba(s[3], 0)); p.fillStyle = g; p.fillRect(0, 0, cage.width, cage.height);
    });
    var out = cage.width / ratio * R / R1; pen.drawImage(cage, X - out / 2, Y - out / 2, out, out);
  }
  function drawPulse(X, y, tip, reach, amp, s) {               // a wave packet on its line, and the arrow down to the cage
    var from = X - reach, to = X + reach, wide = reach * 0.21, k = TAU / (wide * 0.84), path = new Path2D(), g = pen.createLinearGradient(from, 0, to, 0), i, n = 260;
    for (i = 0; i <= n; i++) { var x = mix(from, to, i / n), d = x - X - s.at, h = s.size * Math.exp(-d * d / (2 * wide * wide)) * Math.cos(k * d - s.phase); if (i) path.lineTo(x, y - amp * h); else path.moveTo(x, y - amp * h); }
    g.addColorStop(0, rgba(WINE, 0)); g.addColorStop(0.2, rgba(WINE, 0.8)); g.addColorStop(0.5, rgba(WINE, 1)); g.addColorStop(0.8, rgba(WINE, 0.8)); g.addColorStop(1, rgba(WINE, 0)); pen.strokeStyle = g;
    [[4.4, 0.05], [2.3, 0.12], [1, 1]].forEach(function (q) { pen.globalAlpha = q[1] * s.alpha; pen.lineWidth = R1 * 0.034 * q[0]; pen.stroke(path); });
    var top = y + amp * 0.62, end = mix(top, tip, s.arrow), w = R1 * 0.045, point = R1 * 0.15;
    if (end - top > point) {
      g = pen.createLinearGradient(0, top, 0, end); g.addColorStop(0, rgba(WINE, 0)); g.addColorStop(0.5, rgba(WINE, 0.85)); g.addColorStop(1, rgba(WINE, 1)); pen.globalAlpha = s.alpha; pen.fillStyle = g;
      pen.beginPath(); pen.moveTo(X - w, top); pen.lineTo(X + w, top); pen.lineTo(X + w, end - point); pen.lineTo(X + point * 0.86, end - point); pen.lineTo(X, end); pen.lineTo(X - point * 0.86, end - point); pen.lineTo(X - w, end - point); pen.closePath(); pen.fill();
    }
    pen.globalAlpha = 1;
  }
  function drawElectron(X, Y, R, from, to) {
    var g = pen.createLinearGradient(from, 0, to, 0); g.addColorStop(0, rgba(WINE, 0)); g.addColorStop(0.35, rgba(WINE, 0.7)); g.addColorStop(1, rgba(WINE, 1));
    pen.strokeStyle = g; pen.lineWidth = Math.max(2, R * 0.03); pen.beginPath(); pen.moveTo(from, Y); pen.lineTo(to, Y); pen.stroke();
    halo(pen, to, Y, 0.34 * R, WINE, 0.5); pen.fillStyle = rgba(WINE, 1); pen.beginPath(); pen.arc(to, Y, 0.085 * R, 0, TAU); pen.fill(); pen.fillStyle = '#fff'; pen.beginPath(); pen.arc(to - 0.02 * R, Y - 0.024 * R, 0.034 * R, 0, TAU); pen.fill();
  }
  function drawWave(X, Y, r, R, alpha) {                       // one electron wave leaving the cage, left and right
    [0, Math.PI].forEach(function (side) { for (var k = 0; k < 3; k++) { pen.strokeStyle = rgba(WINE, alpha * 0.3); pen.lineWidth = R * (0.012 + 0.008 * k); pen.beginPath(); pen.arc(X, Y, r, side - 0.92 + 0.24 * k, side + 0.92 - 0.24 * k); pen.stroke(); } });
  }

  /* --- Scenes 1 and 2 at any moment: p = 0 to 1 is the pulse, 1 to 2 the electron --- */
  function paint(p) {
    var t = Math.min(p, 1), u = Math.max(0, p - 1), go = smooth(part(u, 0, 0.3)), flash = p < 1 ? 0.6 * smooth(part(t, 0.92, 1)) : 0.6 * (1 - smooth(part(u, 0, 0.45)));
    var X = box.x, top = box.y + Math.max(0, (box.h - 3.5 * R1) / 2), Y = mix(top + 2.2 * R1, box.y + box.h / 2, go), R = R1 * mix(1, 0.82, go), line = top + 0.36 * R1, reach = Math.min(box.w / 2 - 12, 1.65 * R1), come = easeOut(part(t, 0, 0.5));
    pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.globalAlpha = 1; pen.globalCompositeOperation = 'source-over'; pen.clearRect(0, 0, W, H); pen.lineCap = 'round'; pen.lineJoin = 'round';
    halo(pen, X, Y, 1.75 * R, night ? FAR : WHITE, night ? 0.3 : 0.55); if (flash) halo(pen, X, Y, 2 * R, WHITE, (night ? 0.35 : 0.9) * flash);
    var s = R * 4.4; pen.globalCompositeOperation = 'lighter'; pen.drawImage(floor, X - s / 2, Y + 1.06 * R - s * 0.2, s, s * 0.5); pen.globalCompositeOperation = 'source-over';
    if (u) {
      var out = easeOut(part(u, 0.2, 0.9)), edge = Math.min(1.75 * R, box.w / 2 - 0.16 * R - 8), axis = smooth(part(u, 0.05, 0.25));
      [0, 0.3].forEach(function (late) { var q = part(u, 0.18 + late * 0.5, 0.95 + late * 0.4); if (q > 0) drawWave(X, Y, mix(1.02, 1.5, easeOut(q)) * R, R, smooth(q / 0.2) * (late ? 0.95 : mix(1, 0.45, q))); });
      if (axis) { pen.setLineDash([2, 7]); pen.strokeStyle = rgba(WINE, 0.55 * axis); pen.lineWidth = 1.6; pen.beginPath(); pen.moveTo(X - (box.w / 2 + 8) * axis, Y); pen.lineTo(X + (box.w / 2 + 8) * axis, Y); pen.stroke(); pen.setLineDash([]); }
    }
    drawCage(X, Y, R, 0.05 + 0.3 * smooth(p / 2), flash, sets[p < 1 ? 0 : 1]);
    if (u && out > 0) drawElectron(X, Y, R, X + 1.02 * R, X + Math.max(1.08 * R, mix(1.02 * R, edge, out)));
    if (u < 0.3) {
      drawPulse(X, line, Y - 1.1 * R1, reach, 0.36 * R1, { at: mix(-0.62 * reach, 0, come), size: smooth(0.35 + t / 0.4), phase: -9 * (1 - come), arrow: smooth(part(t, 0.42, 0.68)), alpha: 1 - smooth(part(u, 0, 0.22)) });
      var fall = part(t, 0.66, 0.96); if (fall > 0 && fall < 1) { halo(pen, X, mix(line, Y - R, fall), 0.3 * R1, WINE, 0.6); pen.fillStyle = '#fff'; pen.beginPath(); pen.arc(X, mix(line, Y - R, fall), 0.05 * R1, 0, TAU); pen.fill(); }
    }
  }

  /* --- Where the reader is: 0 at the first scene, 4 at the end of the last one --- */
  var goal = 0, shown = -1, now = 0, queued = 0, before = 0, ready = false, near = false, surface = null, asked = false, drawn = '';
  function read() { goal = clamp((head - root.getBoundingClientRect().top) / long, 0, 1) * 4; }
  function show(p) {
    var at = Math.floor(Math.min(p, LAST)) + 1, i, t, state;
    if (at !== now) { now = at; root.setAttribute('data-at', at); }
    for (i = 0; i < 4; i++) bars[i].style.setProperty('--part', clamp(p - i, 0, 1).toFixed(3));
    if (p < 2.12) paint(Math.min(p, 2));                                                 // a little longer, while it fades out
    if (surface && p > 1.9) {
      t = Math.min(p, LAST); state = t < 3 ? [0, Math.round(mix(-2190, 2200, smooth(part(t - 2, 0.02, 0.9))))] : [Math.round(150 * smooth(part(t - 3, 0.12, 0.62))), 2200];
      if (state.join() !== drawn) { drawn = state.join(); surface.shape(state[0], state[1]); }
    }
  }
  function frame(time) {
    queued = 0; if (!ready) return;
    var dt = Math.min(50, time - before || 16), gap; before = time; read(); gap = goal - shown;
    if (shown < 0 || Math.abs(gap) > 1.6) shown = goal; else shown += gap * (1 - Math.exp(-dt / 85));       // follows the finger closely, and evens out the steps of a mouse wheel
    if (Math.abs(goal - shown) < 0.0008) shown = goal;
    show(shown); if (shown !== goal) wake();
  }
  function wake() { if (!queued && ready && near) { before = performance.now(); queued = window.requestAnimationFrame(frame); } }

  function begin() {
    if (!MOVING.matches || root.classList.contains('is-still')) { ready = false; return; }
    if (!measure()) return;
    ready = true; read(); shown = goal; drawn = ''; show(shown); root.classList.add('is-drawn');
  }
  function fetchSurface() {
    if (asked || !MOVING.matches || !window.KPStreaking && document.readyState !== 'complete') return; asked = true;      // streaking-figure.js may still be on its way
    if (!window.KPStreaking || !window.WebGL2RenderingContext) { root.classList.add('no-trace'); return; }
    window.KPStreaking(place).then(function (view) { surface = view; drawn = ''; root.classList.add('has-trace'); if (ready) show(Math.max(0, shown)); }).catch(function () { root.classList.add('no-trace'); });
  }
  place.addEventListener('webglcontextlost', function () { root.classList.remove('has-trace'); root.classList.add('no-trace'); }, true);
  place.addEventListener('webglcontextrestored', function () { root.classList.remove('no-trace'); root.classList.add('has-trace'); }, true);

  new IntersectionObserver(function (list) { near = list[list.length - 1].isIntersecting; if (near) { if (!ready) begin(); fetchSurface(); wake(); } }, { rootMargin: '900px 0px' }).observe(root);
  window.addEventListener('scroll', wake, { passive: true });
  root.addEventListener('focusin', function (event) {                                     // with the Tab key, the link of the last scene brings that scene on stage
    var scene = event.target.closest('.story__scene'), n = scene ? Array.prototype.indexOf.call(scene.parentNode.children, scene) : -1;
    if (ready && n >= 0 && n + 1 !== now) window.scrollTo({ top: window.scrollY + root.getBoundingClientRect().top - head + long * (n + 0.85) / 4, behavior: 'auto' });
  });
  var sizes = new ResizeObserver(function () { if (near) begin(); }); sizes.observe(stage); if (header) sizes.observe(header);
  MOVING.addEventListener('change', function () { if (near) { begin(); fetchSurface(); } });
  new MutationObserver(function () { if (ready && measure()) { drawn = ''; show(Math.max(0, shown)); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });     // the sun button
  window.addEventListener('load', function () { if (near) { if (!ready) begin(); fetchSurface(); } });
}());
