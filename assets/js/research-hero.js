/* The hero of the Research page: the infographic as a live drawing.
   A true C60 cage that turns under the finger, the pulse, and the four measurable signatures, which play on the cage.
   Words, ring and icons are ordinary HTML and SVG in _includes/research-hero.html; this file draws only what moves.
   Nothing is drawn while nothing moves. With "reduce motion" on, every change is shown at once, without movement. */
(function () {
  'use strict';

  var root = document.querySelector('.c60'), figure = root && root.closest('.research-hero__visual');
  if (!root || !window.CSS || !window.CSS.supports('width', '1cqw')) return;          // older browsers show the picture
  var canvas = root.querySelector('.c60__live'), pen = canvas.getContext && canvas.getContext('2d');
  if (!pen) { figure.classList.add('is-picture'); return; }

  var STILL = window.matchMedia('(prefers-reduced-motion: reduce)');
  var stage = root.querySelector('.c60__cage'), wave = root.querySelector('.c60__wave'), title = root.querySelector('.c60__name');
  var trigger = root.querySelector('.c60__pulse'), hint = root.querySelector('.c60__hint'), more = root.querySelector('.c60__more');
  var buttons = Array.prototype.slice.call(root.querySelectorAll('.c60__signature'));
  var TAU = Math.PI * 2;

  /* What each signature shows on the cage, and where the page says more about it */
  var SIGNS = {
    angles: { run: 3.4, more: ['#beta-figure-title', 'DCS figure'] },
    beta: { run: 4.4, more: ['#beta-figure-title', 'DCS figure'] },
    delays: { run: 4.4, more: ['#streaking-figure-title', 'Streaking figure'] },
    spectrum: { run: 3.6, more: ['#fullerene-photoelectron-distributions', 'Cross sections'] }
  };

  /* Every colour comes from _sass/_colours.scss; the carbon atoms are plain graphite. The colours are read when the drawing
     starts, not before: in Safari the style sheet can arrive after this script. */
  var styles = window.getComputedStyle(root), WHITE = [255, 255, 255], SPARK, EMBER, WINE, GLOW, PALE, SAND, INK, GLEAM;
  function tone(name) { var hex = styles.getPropertyValue(name).trim(); return /^#[0-9a-f]{6}$/i.test(hex) ? [1, 3, 5].map(function (i) { return parseInt(hex.substr(i, 2), 16); }) : null; }
  function readColours() {
    var signs = Object.keys(SIGNS); signs.forEach(function (key) { SIGNS[key].color = tone('--sign-' + key); });
    SPARK = tone('--field-label'); EMBER = tone('--glow-far'); WINE = tone('--field-soft'); GLOW = tone('--glow-near'); PALE = tone('--glow-white'); SAND = tone('--field-label'); INK = tone('--on-field');
    ORBITS[0].c = EMBER; ORBITS[1].c = SAND;
    GLEAM = INK && INK[1] > 128 ? 'lighter' : 'source-over';                          // coloured light adds up on a dark ground; on a light one it is simply painted
    return [SPARK, EMBER, WINE, GLOW, PALE, SAND, INK].concat(signs.map(function (key) { return SIGNS[key].color; })).every(Boolean);
  }

  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function easeOut(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + clamp(a, 0, 1).toFixed(3) + ')'; }
  function blend(a, b, t) { return [0, 1, 2].map(function (i) { return Math.round(mix(a[i], b[i], t)); }); }

  /* --- C60: a truncated icosahedron with 60 atoms and 90 bonds, one hexagon facing the reader ----------------- */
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
  (function () {                                              // the hexagon around (1, 1, 1) turns to the front, two of its sides level
    var z = [1, 1, 1].map(function (q) { return q / Math.sqrt(3); }), near = atoms.slice().sort(function (a, b) { return b[0] + b[1] + b[2] - a[0] - a[1] - a[2]; })[0];
    var d = near[0] * z[0] + near[1] * z[1] + near[2] * z[2], x = near.map(function (q, i) { return q - d * z[i]; }), l = Math.hypot(x[0], x[1], x[2]);
    x = x.map(function (q) { return q / l; });
    var y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], size = Math.hypot(near[0], near[1], near[2]);
    atoms = atoms.map(function (a) { return [x, y, z].map(function (e) { return (a[0] * e[0] + a[1] * e[1] + a[2] * e[2]) / size; }); });
  }());

  /* Turning: `turn` holds the orientation as a 3 × 3 matrix; every drag adds a small rotation about the screen's axes */
  function rotation(yaw, pitch) {
    var a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch);
    return [a, 0, b, b * d, c, -a * d, -b * c, d, a * c];
  }
  function times(m, n) {
    var r = [], i, j;
    for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) r.push(m[3 * i] * n[j] + m[3 * i + 1] * n[3 + j] + m[3 * i + 2] * n[6 + j]);
    return r;
  }
  var HOME = rotation(0.09, -0.06), turn = HOME, entry = 0, spin = [0, 0], lean = [0, 0], goal = [0, 0];

  /* --- Places on the page, read from the layout, so that phone and desktop need no numbers here ---------------- */
  var ratio = 1, W = 0, H = 0, X = 0, Y = 0, R = 0, line = null, name = null, icons = [], aura = null, floor = null, cage = null, inner = null, shine = null, balls = [], big = false;
  function measure() {
    var b = canvas.getBoundingClientRect(), wide = window.getComputedStyle(root.firstElementChild).getPropertyValue('--wide').trim() === '1';
    var seats = [stage, wave, title].concat(buttons.map(function (el) { return el.querySelector('.c60__icon'); })).map(function (el) {
      var r = el.getBoundingClientRect(); return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2, w: r.width, h: r.height };
    });
    if (!b.width || !b.height || !readColours()) return false;
    W = b.width; H = b.height; ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
    var q = seats[0]; X = q.x; Y = q.y; R = q.w / 2.24; big = wide;                    // the large layout
    line = seats[1]; name = seats[2]; icons = seats.slice(3);
    makeBalls(); makeLight();
    var s = Math.ceil(R * 2.6 * ratio); cage = sheet(s, s); inner = cage.getContext('2d');
    shine = sheet(s, s); var p = shine.getContext('2d');                                // coloured light that falls on the cage
    light(p, 0, 1.25, 1.15, SPARK, 0.6); light(p, 1.08, -0.08, 0.72, EMBER, 0.42); light(p, -1.1, -0.5, 0.8, EMBER, 0.3);
    return true;
  }

  /* --- Ready-made pieces: shiny balls at ten depths, and the light behind and below the cage ------------------ */
  function sheet(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  function makeBalls() {
    var size = Math.ceil(R * 0.3 * ratio) + 2, deep = WINE, level, tones = [[0, [255, 255, 255]], [0.13, [240, 234, 231]], [0.36, [172, 163, 161]], [0.68, [88, 80, 80]], [1, [28, 23, 24]]];
    balls = [];
    for (level = 0; level < 10; level++) {
      var c = sheet(size, size), p = c.getContext('2d'), r = size / 2 - 1, t = Math.pow(1 - level / 9, 1.05) * 0.88;
      p.translate(size / 2, size / 2);
      var g = p.createRadialGradient(-0.3 * r, -0.36 * r, 0.02 * r, -0.08 * r, -0.1 * r, 1.12 * r);
      tones.forEach(function (s) { g.addColorStop(s[0], rgba(blend(s[1], deep, t), 1)); });
      p.fillStyle = g; p.beginPath(); p.arc(0, 0, r, 0, TAU); p.fill();
      p.globalCompositeOperation = 'source-atop';                                      // light from the glow under the cage
      g = p.createRadialGradient(0.1 * r, 1.05 * r, 0, 0.1 * r, 1.05 * r, 0.95 * r); g.addColorStop(0, rgba(GLOW, 0.8)); g.addColorStop(1, rgba(SPARK, 0));
      p.fillStyle = g; p.fillRect(-r, -r, 2 * r, 2 * r);
      balls.push(c);
    }
  }
  function halo(p, x, y, r, c, a, squash) {
    p.save(); p.translate(x, y); p.scale(1, squash || 1);
    var g = p.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgba(c, a)); g.addColorStop(0.3, rgba(c, a * 0.52)); g.addColorStop(0.62, rgba(c, a * 0.15)); g.addColorStop(1, rgba(c, 0));
    p.fillStyle = g; p.fillRect(-r, -r, 2 * r, 2 * r); p.restore();
  }
  function makeLight() {
    aura = sheet(W * ratio, H * ratio); floor = sheet(W * ratio, H * ratio);
    var p = aura.getContext('2d'), k, y = Y + 1.06 * R, room = Math.min(X, W - X) - 1, far = Math.min(2.25 * R, room); p.scale(ratio, ratio);
    var rim = p.createRadialGradient(X, Y, 0, X, Y, far);                         // brightest around the cage, deep inside it
    [[0, 0.1], [0.45, 0.2], [0.78, 0.55], [0.94, 0.95], [1.06, 0.62], [1.2, 0.45], [1.35, 0.32], [1.5, 0.215], [1.65, 0.135], [1.8, 0.078], [1.95, 0.04], [2.1, 0.014]].forEach(function (q) { var at = q[0] * R / far; if (at < 1) rim.addColorStop(at, rgba(blend(WINE, EMBER, q[1]), 0.8 * q[1] * (1 - smooth((at - 0.55) / 0.45)))); });
    rim.addColorStop(1, rgba(WINE, 0)); p.fillStyle = rim; p.fillRect(X - far, Y - far, 2 * far, 2 * far);
    p = floor.getContext('2d'); p.scale(ratio, ratio); p.globalCompositeOperation = 'lighter';
    halo(p, X, y, Math.min(2.1 * R, room), EMBER, 0.6, 0.15); halo(p, X, y, 1.2 * R, SPARK, 0.55, 0.22); halo(p, X, y, 0.95 * R, SPARK, 0.6, 0.17); halo(p, X, y, 0.42 * R, GLOW, 0.8, 0.36);
    for (k = 0; k < 3; k++) {                                                          // the curved edge of the light under the cage
      var w = Math.min((1.62 - 0.24 * k) * R, room), h = (0.3 - 0.055 * k) * R, g = p.createLinearGradient(X - w, 0, X + w, 0);
      g.addColorStop(0, rgba(SPARK, 0)); g.addColorStop(0.5, rgba(GLOW, 0.75 - 0.16 * k)); g.addColorStop(1, rgba(SPARK, 0));
      p.strokeStyle = g; p.lineWidth = Math.max(0.8, 0.012 * R); p.beginPath(); p.ellipse(X, y + h, w, h, 0, Math.PI, TAU); p.stroke();
    }
  }

  function light(p, x, y, q, c, a) {                          // a round light on the cage's own sheet, in cage radii from its centre
    var h = cage.width / 2, r = R * ratio, g = p.createRadialGradient(h + x * r, h + y * r, 0, h + x * r, h + y * r, q * r);
    g.addColorStop(0, rgba(c, a)); g.addColorStop(1, rgba(c, 0)); p.fillStyle = g; p.fillRect(0, 0, cage.width, cage.height);
  }

  /* A line with a little light around it: wide and faint first, then the line itself */
  function neon(path, c, width, alpha, stroke) {
    [[4.4, 0.05], [2.3, 0.12], [1, 1]].forEach(function (s) { pen.globalAlpha = alpha * s[1]; pen.strokeStyle = stroke || rgba(c, 1); pen.lineWidth = width * s[0]; pen.stroke(path); });
    pen.globalAlpha = 1;
  }
  var dots = {};                                               // an electron: by night a white point in coloured light, by day a dark one; painted once for each colour
  function spark(x, y, r, c, a) {
    var key = c.join() + GLEAM, d = r * 8.8;
    if (!dots[key]) { dots[key] = sheet(72, 72); var p = dots[key].getContext('2d'); halo(p, 36, 36, 36, c, GLEAM === 'lighter' ? 0.75 : 0.45); halo(p, 36, 36, 12.3, GLEAM === 'lighter' ? WHITE : c, 1); if (GLEAM !== 'lighter') { p.fillStyle = rgba(c, 1); p.beginPath(); p.arc(36, 36, 6.4, 0, TAU); p.fill(); } }
    pen.globalAlpha = clamp(a, 0, 1); pen.drawImage(dots[key], x - d / 2, y - d / 2, d, d); pen.globalAlpha = 1;
  }

  /* --- The pulse: a wave packet on its line, then light down the arrow ---------------------------------------- */
  function drawPulse(s) {
    var from = line.x - line.w / 2, to = line.x + line.w / 2, amp = line.h / 2, wide = big ? line.w * 0.084 : line.w * 0.115, k = TAU / (wide * 0.84), n = 260, i, path = new Path2D();
    for (i = 0; i <= n; i++) {
      var x = mix(from, to, i / n), y = 0;
      s.packets.forEach(function (q) { var d = x - X - q.at; y += q.size * Math.exp(-d * d / (2 * wide * wide * q.wide * q.wide)) * Math.cos(k / q.wide * d - q.phase); });
      if (i) path.lineTo(x, line.y - amp * y); else path.moveTo(x, line.y - amp * y);
    }
    var g = pen.createLinearGradient(from, 0, to, 0), a = clamp((X - from) / (to - from), 0.2, 0.8);
    g.addColorStop(0, rgba(SPARK, 0)); g.addColorStop(Math.max(0.02, a - 0.3), rgba(SPARK, 0.8)); g.addColorStop(a, rgba(SPARK, 1)); g.addColorStop(Math.min(0.98, a + 0.3), rgba(SPARK, 0.8)); g.addColorStop(1, rgba(SPARK, 0));
    neon(path, SPARK, big ? R * 0.03 : R * 0.034, 1, g); pen.globalAlpha = 0.7; pen.strokeStyle = g; pen.lineWidth = R * 0.012; pen.stroke(path); pen.globalAlpha = 1;
    if (s.bright) neon(path, SPARK, R * 0.03, s.bright * 0.6, g);
    // the arrow from the pulse to the cage
    var top = line.y + amp * 0.62, tip = name.y - name.h / 2 - R * (big ? 0.015 : 0.03), w = R * (big ? 0.035 : 0.04), head = R * 0.13;
    if (tip - top > head) {
      g = pen.createLinearGradient(0, top, 0, tip); g.addColorStop(0, rgba(SPARK, 0)); g.addColorStop(0.5, rgba(SPARK, 0.85)); g.addColorStop(1, rgba(SPARK, 1));
      pen.fillStyle = g; pen.beginPath(); pen.moveTo(X - w, top); pen.lineTo(X + w, top); pen.lineTo(X + w, tip - head); pen.lineTo(X + head * 0.86, tip - head); pen.lineTo(X, tip); pen.lineTo(X - head * 0.86, tip - head); pen.lineTo(X - w, tip - head); pen.closePath(); pen.fill();
    }
    if (s.light > 0 && s.light < 1) spark(X, mix(line.y, Y - R, s.light), R * 0.075, SPARK, 1);
  }

  /* --- Two orbits, half behind and half in front of the cage --------------------------------------------------- */
  var ORBITS = [{ a: 1.6, b: 0.5, tilt: -0.22, x: -0.16, y: -0.24, at: 2.62 }, { a: 1.6, b: 0.4, tilt: -0.46, x: -0.08, y: 0.08, at: 5.92 }];
  function drawOrbits(front, run) {
    ORBITS.forEach(function (o, i) {
      if (!big) o = { a: o.a * 0.8, b: o.b, tilt: o.tilt, x: o.x + 0.06, y: o.y, c: o.c, at: o.at };
      var tilt = o.tilt + lean[0] * 0.16, b = o.b * (1 + lean[1] * 0.5), x = X + o.x * R, y = Y + o.y * R, path = new Path2D(), small = new Path2D();
      path.ellipse(x, y, o.a * R, b * R, tilt, front ? 0 : Math.PI, front ? Math.PI : TAU); small.ellipse(x - 0.03 * R, y, o.a * 0.84 * R, b * 0.8 * R, tilt, front ? 0 : Math.PI, front ? Math.PI : TAU);
      neon(path, o.c, R * 0.017, front ? 0.7 : 0.85); neon(small, o.c, R * 0.008, front ? 0.32 : 0.28);
      var t = (o.at + (i ? -1 : 1) * run + 4 * TAU) % TAU;
      if ((Math.sin(t) >= 0) === front) { var u = o.a * R * Math.cos(t), v = b * R * Math.sin(t); spark(x + u * Math.cos(tilt) - v * Math.sin(tilt), y + u * Math.sin(tilt) + v * Math.cos(tilt), R * 0.04, i ? SAND : SPARK, front ? 1 : 0.6); }
    });
  }

  /* --- The cage ------------------------------------------------------------------------------------------------ */
  function entering(now) { return entry * (1 - easeOut((now - firedAt) / 3300)); }     // the first turn into view
  function drawCage(s) {
    var m = times(rotation(lean[0] + entering(s.now), lean[1]), turn), half = cage.width / 2, r = R * ratio * (1 + 0.035 * s.flash), far = 4.4, items = [], p = inner;
    var points = atoms.map(function (a) {
      var z = m[6] * a[0] + m[7] * a[1] + m[8] * a[2], k = far / (far - z);
      return [half + r * 0.96 * k * (m[0] * a[0] + m[1] * a[1] + m[2] * a[2]), half - r * 0.96 * k * (m[3] * a[0] + m[4] * a[1] + m[5] * a[2]), z, k];
    });
    points.forEach(function (q, i) { items.push([q[2], i, -1]); });
    bonds.forEach(function (b) { items.push([(points[b[0]][2] + points[b[1]][2]) / 2 - 0.03, b[0], b[1]]); });
    items.sort(function (a, b) { return a[0] - b[0]; });
    p.setTransform(1, 0, 0, 1, 0, 0); p.globalCompositeOperation = 'source-over'; p.clearRect(0, 0, cage.width, cage.height); p.lineCap = 'butt';
    items.forEach(function (it) {
      var a = points[it[1]], near = (it[0] + 1) / 2, d;
      if (it[2] < 0) { d = 2 * r * 0.112 * a[3]; p.drawImage(balls[clamp(Math.round(near * 9), 0, 9)], a[0] - d / 2, a[1] - d / 2, d, d); return; }
      var b = points[it[2]], w = r * 0.05 * (a[3] + b[3]) / 2, x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1, nx = -y / l, ny = x / l; if (ny > 0) { nx = -nx; ny = -ny; }
      [[1, 0, [30, 24, 25]], [0.7, 0.1, [96, 88, 88]], [0.24, 0.2, [226, 218, 214]]].forEach(function (layer) {
        p.strokeStyle = rgba(blend(layer[2], WINE, Math.pow(1 - near, 1.05) * 0.9), 1); p.lineWidth = w * layer[0];
        p.beginPath(); p.moveTo(a[0] + nx * w * layer[1], a[1] + ny * w * layer[1]); p.lineTo(b[0] + nx * w * layer[1], b[1] + ny * w * layer[1]); p.stroke();
      });
    });
    p.globalCompositeOperation = 'source-atop'; p.drawImage(shine, 0, 0);
    if (s.flash > 0.01) light(p, 0, 0, 1.3, PALE, 0.6 * s.flash);
    if (s.tint) light(p, 0, 0, 1.25, s.tint, 0.3 * s.show);
    pen.drawImage(cage, X - half / ratio, Y - half / ratio, cage.width / ratio, cage.height / ratio);
  }

  /* --- Arrows from the cage to the four signatures --------------------------------------------------------------- */
  function arrow(i) {
    var q = icons[i], k = [-0.95, -0.42, -0.02, 0.36][i], e = { x: q.x - q.w / 2 - R * (big ? 0.09 : 0.05), y: q.y }, s = { x: X + R * (big ? 1.17 : 1.04), y: Y + k * R };
    if (i === 1) { s.x -= 0.02 * R; }
    var c1 = { x: mix(s.x, e.x, 0.1), y: mix(s.y, e.y, 0.62) }, c2 = { x: mix(s.x, e.x, 0.45), y: e.y };
    return { s: s, e: e, at: function (t) { var u = 1 - t; return [u * u * u * s.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * e.x, u * u * u * s.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * e.y]; }, path: function (p) { p.moveTo(s.x, s.y); p.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, e.x, e.y); } };
  }
  function drawArrows(s) {
    buttons.forEach(function (el, i) {
      var c = SIGNS[el.getAttribute('data-signature')].color, a = arrow(i), path = new Path2D(), g = pen.createLinearGradient(a.s.x, a.s.y, a.e.x, a.e.y), h = R * (big ? 0.075 : 0.085), on = chosen === el.getAttribute('data-signature'), hot = clamp((on ? 0.9 : 0) + s.hot[i], 0, 1);
      a.path(path); g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.3, rgba(c, 0.6)); g.addColorStop(1, rgba(blend(c, WHITE, 0.25 * hot), 1));
      neon(path, c, R * (big ? 0.036 : 0.038), 0.85 + 0.15 * hot, g); if (hot) neon(path, c, R * 0.05, 0.4 * hot, g);
      pen.fillStyle = rgba(blend(c, WHITE, 0.08 + 0.4 * hot), 1); pen.beginPath(); pen.moveTo(a.e.x + h * 0.95, a.e.y); pen.lineTo(a.e.x - h * 0.7, a.e.y - h * 0.8); pen.lineTo(a.e.x - h * 0.7, a.e.y + h * 0.8); pen.closePath(); pen.fill();
      if (hot) halo(pen, a.e.x, a.e.y, h * 3, c, 0.5 * hot);
      s.trains[i].forEach(function (t) { if (t > 0 && t < 1) { var q = a.at(t); spark(q[0], q[1], R * 0.045, c, 1); } });
    });
  }

  /* --- The signatures, played on the cage. The light comes from above, so its polarization is level. ------------ */
  var electrons = [];
  (function () {                                              // 90 directions drawn once from 1 + β P₂(cos θ) with β = 1.5
    var seed = 7; function random() { seed = seed * 16807 % 2147483647; return seed / 2147483647; }
    while (electrons.length < 90) { var c = 2 * random() - 1; if (random() * 2.5 < 1 + 1.5 * (3 * c * c - 1) / 2) { var f = TAU * random(), s = Math.sqrt(1 - c * c); electrons.push({ x: c, y: s * Math.cos(f), z: s * Math.sin(f), wait: random() * 2.3, pace: 0.75 + 0.5 * random() }); } }
  }());
  function lobes(beta, size, c, alpha) {                      // outline and hoops of the surface 1 + β P₂(cos θ) around the level axis
    var unit = (big ? 0.66 : 0.58) * R * size, path = new Path2D(), i, t, r;
    for (i = 0; i <= 120; i++) { t = i / 120 * TAU; r = unit * Math.max(0, 1 + beta * (3 * Math.cos(t) * Math.cos(t) - 1) / 2); if (i) path.lineTo(X + r * Math.cos(t), Y - r * Math.sin(t)); else path.moveTo(X + r * Math.cos(t), Y - r * Math.sin(t)); }
    var reach = unit * Math.max(1 + beta, 1 - beta / 2, 0.4), g = pen.createRadialGradient(X, Y, 0, X, Y, reach), before = pen.globalCompositeOperation;
    g.addColorStop(0, rgba(c, 0.06)); g.addColorStop(0.55, rgba(c, 0.26)); g.addColorStop(1, rgba(c, 0.58)); pen.globalCompositeOperation = 'source-over';
    pen.globalAlpha = alpha; pen.fillStyle = g; pen.fill(path); pen.globalAlpha = 1; neon(path, c, R * 0.016, alpha);
    for (i = 1; i < 12; i++) {
      t = i / 12 * Math.PI; r = unit * Math.max(0, 1 + beta * (3 * Math.cos(t) * Math.cos(t) - 1) / 2); var h = Math.abs(r * Math.sin(t)); if (h < 1) continue;
      pen.strokeStyle = rgba(blend(c, WHITE, 0.35), 0.4 * alpha); pen.lineWidth = Math.max(0.6, R * 0.007); pen.beginPath(); pen.ellipse(X + r * Math.cos(t), Y, h * 0.2, h, 0, 0, TAU); pen.stroke();
    }
    pen.globalCompositeOperation = before;
  }
  function shell(r, c, alpha) {                               // one electron wave leaving the cage, left and right
    [0, Math.PI].forEach(function (side) {
      for (var k = 0; k < 3; k++) {                                                    // below, it ends above the line of text
        var path = new Path2D(), open = 0.92 - 0.24 * k, low = Math.min(open, Math.asin(Math.min(1, 0.84 * R / r)));
        path.arc(X, Y, r, side - (side ? low : open), side + (side ? open : low)); neon(path, c, R * (0.012 + 0.008 * k), alpha * 0.42);
      }
    });
  }
  function play(front, s) {
    var t = s.time, c, i, a; if (!chosen || !s.show) return; c = SIGNS[chosen].color; a = s.show;
    if (chosen === 'angles') {
      if (!front) lobes(1.5, easeOut(t / 0.8), c, 0.95 * a); else lobes(1.5, easeOut(t / 0.8), c, 0.22 * a);
      electrons.forEach(function (e) {
        var q = (t - 0.3 - e.wait) * e.pace; if (q <= 0 || q >= 1 || (e.z > 0) !== front) return; var d = mix(0.7, 1.95, q) * R;
        spark(X + e.x * d, Y - e.y * d, R * 0.024, c, a * Math.sin(Math.PI * q));
      });
    } else if (chosen === 'beta') {
      var b = t < 1.4 ? mix(2, 0, smooth(t / 1.4)) : t < 2.5 ? mix(0, -1, smooth((t - 1.4) / 1.1)) : mix(-1, 1.2, smooth((t - 2.5) / 1.7));
      if (!front) lobes(b, easeOut(t / 0.5), c, 0.95 * a); else lobes(b, easeOut(t / 0.5), c, 0.22 * a);
    } else if (chosen === 'delays') {
      if (front) return; var turnTwo = t >= 2.2, u = turnTwo ? t - 2.2 : t, fade = turnTwo ? 1 : 1 - smooth((t - 1.75) / 0.4), lag = big ? 0.75 : 1.1, r1 = (big ? 1.12 : 1.02) + (big ? 0.42 : 0.3) * Math.min(u, 1.75), r2 = r1 - (big ? 0.42 : 0.3) * lag;
      shell(r1 * R, c, a * fade * smooth(u / 0.25)); if (u > lag) shell(r2 * R, c, a * fade * 0.8 * smooth((u - lag) / 0.25));
      if (u > lag + 0.2) {                                          // the gap between the two waves is the delay
        var k = fade * a * smooth((u - lag - 0.2) / 0.3), x1 = X - r1 * R, x2 = X - r2 * R, y = Y; pen.globalAlpha = k; pen.strokeStyle = pen.fillStyle = rgba(INK, 1); pen.lineWidth = Math.max(1, R * 0.014); pen.beginPath(); pen.moveTo(x1 + R * 0.05, y); pen.lineTo(x2 - R * 0.05, y); pen.stroke();
        [[x1 + R * 0.03, 1], [x2 - R * 0.03, -1]].forEach(function (z) { pen.beginPath(); pen.moveTo(z[0], y); pen.lineTo(z[0] + z[1] * R * 0.07, y - R * 0.04); pen.lineTo(z[0] + z[1] * R * 0.07, y + R * 0.04); pen.fill(); });
        pen.font = 'italic ' + Math.max(13, R * 0.2).toFixed(1) + 'px "KP Math", Georgia, serif'; pen.textAlign = 'center'; pen.globalCompositeOperation = 'source-over'; pen.fillText('τ', (x1 + x2) / 2, y - R * 0.09); pen.globalCompositeOperation = GLEAM; pen.globalAlpha = 1;
      }
    } else {                                                  // the electron cloud swings along the polarization: a plasmon
      var env = Math.exp(-t / 1.5), w = Math.cos(TAU * 1.5 * t) * env;
      for (i = -1; i <= 1; i += 2) { halo(pen, X + i * 0.78 * R, Y, R * (0.95 + 0.25 * i * w), c, a * (front ? 0.2 : 0.62) * (1 + i * w)); }
      if (!front) halo(pen, X + 0.3 * R * w, Y, 1.75 * R, c, a * 0.45);
    }
  }

  /* --- Time ----------------------------------------------------------------------------------------------------- */
  var chosen = null, chosenAt = -1e9, last = null, lastAt = -1e9, firedAt = -1e9, opening = false, started = false, seen = false, queued = 0, before = 0, held = null, hits = [];
  var HIT = 0.62, END = 2.4;                                  // seconds from the start of a pulse to its arrival, and to rest
  function state(now) {
    var t = (now - firedAt) / 1000 - (opening ? 0.9 : 0), s = { now: now, packets: [], bright: 0, light: 0, flash: 0, hot: [0, 0, 0, 0], trains: [[], [], [], []], show: 0, time: 0, tint: null };
    if (opening && t < 0) s.packets.push({ at: mix(-line.w * 0.42, 0, easeOut((t + 0.9) / 0.9)), size: smooth((t + 0.9) / 0.5), wide: 1, phase: -9 * (1 - easeOut((t + 0.9) / 0.9)) });
    else if (t < END) {
      var gone = smooth((t - 0.2) / 0.4), back = easeOut((t - 1.05) / 0.95);
      s.packets.push({ at: 0, size: 1 - gone, wide: 1 - 0.45 * gone, phase: 14 * Math.max(0, t) * (1 - gone * 0.3) });
      s.packets.push({ at: mix(-line.w * 0.42, 0, back), size: smooth((t - 1.05) / 0.6), wide: 1, phase: -9 * (1 - back) });
      s.bright = smooth(t / 0.15) * (1 - gone); s.light = (t - 0.28) / (HIT - 0.28);
      if (t >= HIT) s.flash = Math.exp(-(t - HIT) / 0.42) * (1 - smooth((t - 1.9) / 0.5));
      for (var i = 0; i < 4; i++) for (var k = 0; k < 3; k++) { var q = (t - HIT - 0.05 - 0.1 * i - 0.13 * k) / 0.55; s.trains[i].push(q); s.hot[i] = Math.max(s.hot[i], q > 0 ? 0.9 * (1 - smooth((q - 0.9) / 1.1)) : 0); }
    } else s.packets.push({ at: 0, size: 1, wide: 1, phase: 0 });
    if (chosen) {
      s.time = STILL.matches ? 99 : (now - chosenAt) / 1000; s.show = STILL.matches ? 1 : smooth(s.time / 0.35); s.tint = SIGNS[chosen].color;
      if (s.time >= 0 && s.time < 0.9) s.flash = Math.max(s.flash, 0.55 * Math.exp(-s.time / 0.3));
      if (s.time < 0) { s.show = 0; s.time = 0; }
    }
    return s;
  }
  function busy(now) { return now - firedAt < ((opening ? 0.9 : 0) + END) * 1000 || (chosen && now - chosenAt < SIGNS[chosen].run * 1000 + 100); }

  function paint(now) {
    var s = state(now), run = STILL.matches ? 0 : 0.0011 * Math.min(now - firedAt, 4200) * (now - firedAt < 4200 ? 1 : 0), w = (now - firedAt) / 4200;
    run = STILL.matches || w >= 1 ? 0 : TAU * smooth(w);      // one round of the electrons for every pulse
    pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.globalCompositeOperation = 'source-over'; pen.globalAlpha = 1; pen.clearRect(0, 0, W, H);
    pen.globalAlpha = 1 - (chosen && chosen !== 'angles' ? 0.45 : 0.15) * s.show; pen.drawImage(aura, 0, 0, W, H); pen.globalAlpha = 1; pen.globalCompositeOperation = 'lighter'; pen.drawImage(floor, 0, 0, W, H); pen.globalCompositeOperation = GLEAM; pen.lineCap = 'round'; pen.lineJoin = 'round';
    if (s.flash) { halo(pen, X, Y, 2.1 * R, SPARK, 0.5 * s.flash); }
    drawOrbits(false, run); play(false, s);
    pen.globalCompositeOperation = 'source-over'; drawCage(s); pen.globalCompositeOperation = GLEAM;
    play(true, s); drawOrbits(true, run); pen.globalCompositeOperation = 'source-over'; drawPulse(s); drawArrows(s);
  }

  function frame(now) {
    queued = 0; var dt = Math.min(50, now - before || 16), moving = false; before = now;
    if (!held && Math.abs(spin[0]) + Math.abs(spin[1]) > 2e-5) { turn = times(rotation(spin[0] * dt, spin[1] * dt), turn); var d = Math.exp(-dt / 260); spin[0] *= d; spin[1] *= d; moving = true; }
    for (var i = 0; i < 2; i++) { var g = goal[i] - lean[i]; if (Math.abs(g) > 0.0006) { lean[i] += g * (1 - Math.exp(-dt / 130)); moving = true; } }
    hits = hits.filter(function (h) { if (now < h[1]) return true; if (h[2]) h[0].classList.add(h[2]); else h[0].classList.remove('is-hit', 'is-hot'); return false; });
    paint(now);
    if (moving || held || hits.length || busy(now)) wake();
  }
  function wake() { if (!queued && started) { queued = window.requestAnimationFrame(frame); } }
  function redraw() { if (started && !queued) paint(performance.now()); }

  function fire(first) {
    var now = performance.now();
    if (STILL.matches) { firedAt = -1e9; opening = false; redraw(); return; }
    if (!first && entry) { turn = times(rotation(entering(now), 0), turn); entry = 0; }
    opening = !!first; firedAt = now; before = now; var t0 = now + (opening ? 900 : 0);
    hits = [[trigger, t0, 'is-hot'], [trigger, t0 + 700, '']];
    buttons.forEach(function (el, i) { el.classList.remove('is-hit'); hits.push([el, t0 + (HIT + 0.05 + 0.1 * i + 0.5) * 1000, 'is-hit'], [el, t0 + (HIT + 0.05 + 0.1 * i + 1.1) * 1000, '']); });
    if (chosen) chosenAt = t0 + HIT * 1000;
    if (!first) { spin[0] += 0.0011; }
    wake();
  }
  function choose(el) {
    var key = el.getAttribute('data-signature'); chosen = chosen === key ? null : key; chosenAt = performance.now();
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-signature') === chosen)); });
    hint.hidden = !!chosen; more.hidden = !chosen;
    if (chosen) { more.setAttribute('href', SIGNS[chosen].more[0]); more.firstElementChild.textContent = SIGNS[chosen].more[1]; }
    before = chosenAt; if (STILL.matches) redraw(); else wake();
  }
  trigger.addEventListener('click', function () { fire(false); });
  buttons.forEach(function (el) { el.addEventListener('click', function () { choose(el); }); });

  /* Turning by finger, mouse and keys. A finger moving up or down still scrolls the page. */
  function turned() { hint.classList.add('is-gone'); wake(); }
  stage.addEventListener('pointerdown', function (e) { if (e.button || held) return; held = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, path: 0 }; spin = [0, 0]; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', function (e) {
    if (!held || e.pointerId !== held.id) return;
    var dx = e.clientX - held.x, dy = e.clientY - held.y, dt = Math.max(1, e.timeStamp - held.time), k = 1 / R;
    held.x = e.clientX; held.y = e.clientY; held.time = e.timeStamp; held.path += Math.abs(dx) + Math.abs(dy);
    turn = times(rotation(dx * k, dy * k), turn); spin = [0.7 * dx * k / dt + 0.3 * spin[0], 0.7 * dy * k / dt + 0.3 * spin[1]]; if (held.path > 4) turned();
  });
  function letGo(e) {
    if (!held || e.pointerId !== held.id) return;
    var still = held.path < 5, fresh = e.type === 'pointerup' && e.timeStamp - held.time < 90; held = null;
    if (!fresh || STILL.matches) spin = [0, 0];
    if (still && e.type === 'pointerup') fire(false); else wake();
  }
  stage.addEventListener('pointerup', letGo); stage.addEventListener('pointercancel', letGo);
  stage.addEventListener('keydown', function (e) {
    var k = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] }[e.key];
    if (e.key === 'Home') turn = HOME; else if (k) turn = times(rotation(k[0], k[1]), turn); else return;
    e.preventDefault(); spin = [0, 0]; turned();
  });
  /* The cage leans a little towards the mouse, and turns a little as the page scrolls */
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)'), mouse = [0, 0];
  function aim() {
    if (STILL.matches || !seen) return;
    var b = root.getBoundingClientRect(), off = window.innerHeight / 2 - b.top - b.height / 2;      // 0 when the figure stands in the middle of the screen
    goal = [mouse[0] * 0.34 + clamp(off * 0.0014, -0.8, 0.8), mouse[1] * 0.24]; wake();
  }
  window.addEventListener('scroll', aim, { passive: true });
  window.addEventListener('pointermove', function (e) { if (fine.matches && !held) { mouse = [e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5]; aim(); } }, { passive: true });
  STILL.addEventListener('change', function () { goal = [0, 0]; lean = [0, 0]; spin = [0, 0]; firedAt = -1e9; redraw(); });

  /* --- Start when the figure comes into view; redraw when its size changes --------------------------------------- */
  function begin() { if (started || !measure()) return; started = true; try { paint(performance.now()); } catch (error) { started = false; figure.classList.add('is-picture'); throw error; } root.classList.add('is-live'); if (!STILL.matches) { entry = -1.5; fire(true); } }
  function arrive() { if (!seen || started) return; if (document.fonts && document.fonts.ready) document.fonts.ready.then(begin); else begin(); }
  new ResizeObserver(function () { if (!started) arrive(); else if (measure()) redraw(); }).observe(root);
  new MutationObserver(function () { if (started && measure()) redraw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });   // the sun button
  new IntersectionObserver(function (list) { seen = list[list.length - 1].isIntersecting; arrive(); }, { threshold: 0.45 }).observe(root);
  window.addEventListener('load', function () { if (readColours()) arrive(); else figure.classList.add('is-picture'); });
}());
