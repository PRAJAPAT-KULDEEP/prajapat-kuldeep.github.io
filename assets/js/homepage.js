/* Homepage only. Draws the C60 cage around the portrait, fills its outline like a ball, and turns it as the visitor scrolls or moves the pointer.
   Decoration: it is hidden from screen readers, holds still when "reduce motion" is on, and without this file the
   still drawing in assets/images/home/c60-cage.svg is shown instead. */
(function start(late) {
  'use strict';
  /* Do nothing unless the design in _sass/_home.scss is active (it is off if that file is removed, or in very old browsers).
     Look once more when the page has loaded: the style sheet can arrive after this script. */
  if (!window.getComputedStyle(document.body).getPropertyValue('--home-width')) { if (late !== true) window.addEventListener('load', function () { start(true); }); return; }

  /* Keep each middle dot at the end of a line instead of the start of the next. Only the space before it changes. */
  document.querySelectorAll('.kp > .hero ~ .kp-section .section-intro, .kp > .hero .hero__lede, .kp > .hero .hero__affiliation, .kp > .hero ~ .kp-section .section-more').forEach(function (el) {
    el.childNodes.forEach(function (n) { if (n.nodeType === 3) n.data = n.data.replace(/ \u00b7/g, '\u00a0\u00b7'); });
  });

  var figure = document.querySelector('.kp > .hero > .hero__visual');
  if (!figure || figure.querySelector('.cage')) return;

  /* Truncated icosahedron: 60 atoms, 90 bonds. The 30 bonds shared by two hexagons (the shorter, double ones) are
     drawn heavier than the 60 around the pentagons. */
  var phi = (1 + Math.sqrt(5)) / 2, atoms = [], poles = [], bonds = [];
  var seeds = [[0, 1, 3 * phi], [1, 2 + phi, 2 * phi], [phi, 2, 2 * phi + 1]], size = Math.sqrt(1 + 9 * phi * phi);
  function signed(seed, list) {
    for (var s = 0; s < 8; s++) {
      if ((seed[0] === 0 && s & 1)) continue;
      var v = [s & 1 ? -seed[0] : seed[0], s & 2 ? -seed[1] : seed[1], s & 4 ? -seed[2] : seed[2]];
      for (var c = 0; c < 3; c++) list.push([v[c], v[(c + 1) % 3], v[(c + 2) % 3]]);
    }
  }
  seeds.forEach(function (seed) { signed(seed, atoms); });
  signed([0, 1, phi], poles);
  var ring = atoms.map(function (a) {
    var best = -Infinity, id = 0;
    poles.forEach(function (p, i) { var d = a[0] * p[0] + a[1] * p[1] + a[2] * p[2]; if (d > best) { best = d; id = i; } });
    return id;
  });
  atoms.forEach(function (a, i) {
    for (var j = i + 1; j < atoms.length; j++) {
      var b = atoms[j], d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (Math.abs(d - 2) < 0.01) bonds.push([i, j, ring[i] === ring[j] ? 0 : 1]);
    }
  });

  var NS = 'http://www.w3.org/2000/svg', LEVELS = 3, layers = {}, ball;
  function outline(points) {                                  // convex hull, one half after the other
    var p = points.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function half(list) { var h = []; list.forEach(function (q) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (q[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (q[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(q); }); h.pop(); return h; }
    return 'M' + half(p).concat(half(p.reverse())).map(function (q) { return q[0].toFixed(2) + ' ' + q[1].toFixed(2); }).join('L') + 'Z';
  }
  ['back', 'front'].forEach(function (side) {
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'cage cage--' + side); svg.setAttribute('viewBox', '-100 -100 200 200');
    svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    if (side === 'back') { ball = document.createElementNS(NS, 'path'); ball.setAttribute('class', 'cage__body'); svg.appendChild(ball); }
    layers[side] = [];
    for (var level = 0; level < LEVELS; level++) for (var heavy = 0; heavy < 2; heavy++) {
      var path = document.createElementNS(NS, 'path');
      path.setAttribute('class', 'cage__bond cage__bond--' + level + (heavy ? ' cage__bond--double' : ''));
      svg.appendChild(path); layers[side].push(path);
    }
    var dots = document.createElementNS(NS, 'path'); dots.setAttribute('class', 'cage__atom'); svg.appendChild(dots); layers[side].dots = dots;
    if (side === 'back') figure.insertBefore(svg, figure.firstChild); else figure.appendChild(svg);
  });
  figure.classList.add('has-cage');

  function draw(yaw, pitch) {
    var cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
    var pts = atoms.map(function (a) {
      var x = a[0] * cy + a[2] * sy, z = a[2] * cy - a[0] * sy, y = a[1] * cx - z * sx;
      z = (a[1] * sx + z * cx) / size;
      var k = 92 / size * (1 + 0.07 * z);
      return [x * k, y * k, z];
    });
    ball.setAttribute('d', outline(pts));
    var d = { back: ['', '', '', '', '', ''], front: ['', '', '', '', '', ''] }, dots = { back: '', front: '' };
    bonds.forEach(function (b) {
      var p = pts[b[0]], q = pts[b[1]], z = (p[2] + q[2]) / 2, side = z < 0 ? 'back' : 'front';
      var level = Math.min(LEVELS - 1, Math.floor(Math.abs(z) * LEVELS)); if (side === 'back') level = LEVELS - 1 - level;
      d[side][level * 2 + b[2]] += 'M' + p[0].toFixed(2) + ' ' + p[1].toFixed(2) + 'L' + q[0].toFixed(2) + ' ' + q[1].toFixed(2);
    });
    pts.forEach(function (p) { dots[p[2] < 0 ? 'back' : 'front'] += 'M' + p[0].toFixed(2) + ' ' + p[1].toFixed(2) + 'h0'; });
    ['back', 'front'].forEach(function (side) {
      layers[side].forEach(function (path, i) { path.setAttribute('d', d[side][i]); }); layers[side].dots.setAttribute('d', dots[side]);
    });
  }

  var YAW = 0.36, PITCH = 0.2, still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var now = { yaw: YAW, pitch: PITCH }, goal = { yaw: YAW, pitch: PITCH }, pointer = { x: 0, y: 0 }, queued = false;
  function aim() {
    goal.yaw = YAW + window.scrollY * 0.0016 + pointer.x * 0.5; goal.pitch = PITCH + pointer.y * 0.3; wake();
  }
  function step() {
    queued = false;
    now.yaw += (goal.yaw - now.yaw) * 0.09; now.pitch += (goal.pitch - now.pitch) * 0.09; draw(now.yaw, now.pitch);
    if (Math.abs(goal.yaw - now.yaw) + Math.abs(goal.pitch - now.pitch) > 0.0008) wake();
  }
  function wake() { if (!queued && !still.matches && figure.getBoundingClientRect().bottom > 0) { queued = true; window.requestAnimationFrame(step); } }

  draw(YAW, PITCH);
  if (!still.matches) { now.yaw = YAW - 0.7; wake(); }
  window.addEventListener('scroll', aim, { passive: true });
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener('pointermove', function (e) { pointer.x = e.clientX / window.innerWidth - 0.5; pointer.y = e.clientY / window.innerHeight - 0.5; aim(); }, { passive: true });
  }
  still.addEventListener('change', function () { now.yaw = goal.yaw = YAW; now.pitch = goal.pitch = PITCH; draw(YAW, PITCH); });
}());
