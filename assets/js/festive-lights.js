/* Holiday string lights hanging from the bottom edge of the site header.
   Loaded by site.js only during the holiday window (or with ?lights=on). */
(function () {
  'use strict';

  var header = document.querySelector('.site-header');
  if (!header || !window.requestAnimationFrame) return;

  var COLORS = ['#FF4D5E', '#FFC94D', '#15F096', '#9A45FE', '#4DA8FF'];
  var WIRE = 'rgba(160, 172, 190, 0.55)';
  var HEIGHT = 52;          // canvas band height below the header
  var SPACING = 18;         // px between rope points
  var PIN_EVERY = 9;        // a pin (hook) every N points makes the scallops
  var SLACK = 1.012;        // >1 lets each scallop droop
  var GRAVITY = 0.22;
  var DAMPING = 0.965;

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var canvas = document.createElement('canvas');
  canvas.className = 'festive-lights';
  canvas.setAttribute('aria-hidden', 'true');
  header.insertBefore(canvas, header.firstChild);   // first, so dropdown menus paint over it
  var ctx = canvas.getContext('2d');

  var width = 0, points = [], bulbs = [], restLen = SPACING;
  var pointer = { x: -999, y: -999, px: -999, py: -999, active: false };

  function build() {
    width = header.clientWidth;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(HEIGHT * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = HEIGHT + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var count = Math.max(PIN_EVERY * 2, Math.round(width / SPACING));
    count -= count % PIN_EVERY;              // end on a pin
    var gap = width / count;
    restLen = gap * SLACK;
    points = [];
    bulbs = [];
    for (var i = 0; i <= count; i++) {
      points.push({ x: i * gap, y: 1, ox: i * gap, oy: 1, pinned: i % PIN_EVERY === 0 });
    }
    var n = 0;
    for (var j = 1; j < count; j++) {
      var pos = j % PIN_EVERY;
      if (pos !== 0 && pos % 2 === 0) {
        bulbs.push({
          i: j,
          color: COLORS[n % COLORS.length],
          speed: 0.0018 + Math.random() * 0.0016,
          offset: Math.random() * Math.PI * 2,
          boost: 0
        });
        n++;
      }
    }
    for (var s = 0; s < 240; s++) step(0, false);   // settle into a resting curve
    points.forEach(function (p) { p.ox = p.x; p.oy = p.y; });
  }

  function step(t, live) {
    for (var i = 0; i < points.length; i++) {
      var p = points[i];
      if (p.pinned) continue;
      var vx = (p.x - p.ox) * DAMPING;
      var vy = (p.y - p.oy) * DAMPING;
      p.ox = p.x;
      p.oy = p.y;
      var breeze = live ? Math.sin(t * 0.0007 + i * 0.35) * 0.025 + Math.sin(t * 0.0013 - i * 0.2) * 0.015 : 0;
      p.x += vx + breeze;
      p.y += vy + GRAVITY;

      if (live && pointer.active) {
        var dx = p.x - pointer.x, dy = p.y + 5 - pointer.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < 34 && d > 0.01) {
          var k = 1 - d / 34;
          var mvx = Math.max(-60, Math.min(60, pointer.x - pointer.px));
          var mvy = Math.max(-60, Math.min(60, pointer.y - pointer.py));
          p.x += (dx / d) * k * 4 + mvx * 0.25 * k;
          p.y += (dy / d) * k * 4 + mvy * 0.25 * k;
          for (var b = 0; b < bulbs.length; b++) {
            if (Math.abs(bulbs[b].i - i) <= 1) bulbs[b].boost = Math.min(1, bulbs[b].boost + k * 0.6);
          }
        }
      }
    }
    for (var pass = 0; pass < 8; pass++) {
      for (var m = 1; m < points.length; m++) {
        var a = points[m - 1], c = points[m];
        var ex = c.x - a.x, ey = c.y - a.y;
        var dist = Math.sqrt(ex * ex + ey * ey) || 0.001;
        var diff = (dist - restLen) / dist;
        if (a.pinned && c.pinned) continue;
        if (a.pinned) { c.x -= ex * diff; c.y -= ey * diff; }
        else if (c.pinned) { a.x += ex * diff; a.y += ey * diff; }
        else {
          a.x += ex * diff * 0.5; a.y += ey * diff * 0.5;
          c.x -= ex * diff * 0.5; c.y -= ey * diff * 0.5;
        }
      }
    }
  }

  function draw(t) {
    ctx.clearRect(0, 0, width, HEIGHT);

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (var i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.lineWidth = 1.3;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = WIRE;
    ctx.stroke();

    for (var b = 0; b < bulbs.length; b++) {
      var bulb = bulbs[b];
      var p = points[bulb.i], prev = points[bulb.i - 1], next = points[bulb.i + 1];
      var tx = next.x - prev.x, ty = next.y - prev.y;
      var len = Math.sqrt(tx * tx + ty * ty) || 1;
      var angle = Math.atan2(ty, tx);
      // hang the bulb just below the wire, perpendicular to it
      var bx = p.x - (ty / len) * 6.5;
      var by = p.y + (tx / len) * 6.5;
      var pulse = reduced ? 1 : 0.7 + 0.3 * Math.sin(t * bulb.speed + bulb.offset);
      var glow = Math.min(1.4, pulse + bulb.boost);

      // halo
      var r = 11 + 10 * bulb.boost;
      var g = ctx.createRadialGradient(bx, by + 2, 0, bx, by + 2, r);
      g.addColorStop(0, hexA(bulb.color, 0.55 * glow));
      g.addColorStop(1, hexA(bulb.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by + 2, r, 0, Math.PI * 2);
      ctx.fill();

      // socket + bulb, rotated to follow the wire
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(angle);
      ctx.fillStyle = '#2B3447';
      ctx.fillRect(-2.2, -3.5, 4.4, 3.5);
      ctx.globalAlpha = Math.min(1, 0.55 + 0.45 * glow);
      ctx.fillStyle = bulb.color;
      ctx.beginPath();
      ctx.ellipse(0, 3.5, 3.4 * (1 + 0.2 * bulb.boost), 5 * (1 + 0.2 * bulb.boost), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.6 * glow;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(-1.1, 2, 0.9, 1.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      bulb.boost *= 0.95;
    }
  }

  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + Math.max(0, Math.min(1, a)) + ')';
  }

  function frame(t) {
    if (header.clientWidth !== width) build();
    step(t, true);
    draw(t);
    pointer.px = pointer.x;
    pointer.py = pointer.y;
    requestAnimationFrame(frame);
  }

  window.addEventListener('pointermove', function (e) {
    var rect = canvas.getBoundingClientRect();
    var x = e.clientX - rect.left, y = e.clientY - rect.top;
    if (!pointer.active) { pointer.px = x; pointer.py = y; }
    pointer.x = x;
    pointer.y = y;
    pointer.active = y > -20 && y < HEIGHT + 20;
  }, { passive: true });

  build();
  if (reduced) {
    draw(0);
    window.addEventListener('resize', function () { build(); draw(0); });
  } else {
    requestAnimationFrame(frame);
  }
})();
