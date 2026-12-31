// ============================================================
//  The jackpot scene (owner's reference video, 2026-12-27; drawn with the owner's own art).
//  Clouds roll in around the table, the lucky monk lands in a burst of gold, dragons sweep past, the counter climbs to
//  the jackpot in five hits, then the banner slams in with the name and the amount.
//  It shows money the server has already paid. The counter ends on that exact amount, and nothing here pays anything.
//    JackpotScene.play(host, { title: 'GRAND JACKPOT', amount: 97 }) -> { stop }
// ============================================================
(function () {
  'use strict';
  var A = {}, SRC = { monk: 'assets/sprites/monk_gold_big.png', edragon: 'assets/sprites/edragon.png', serpent: 'assets/sprites/serpent.png' };
  function load() { for (var k in SRC) if (!A[k]) { A[k] = new Image(); A[k].src = SRC[k]; } }
  var ok = function (i) { return i && i.complete && i.naturalWidth > 0; }, TAU = Math.PI * 2;
  var cl = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; }, ease = function (x) { x = cl(x); return x * x * (3 - 2 * x); };
  var back = function (x) { x = cl(x) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; }, usd = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  var HITS = [1.5, 2.25, 3.0, 3.75, 4.5], SLAM = 5.5, END = 9.2, SHARE = [.1, .15, .2, .25, .3];

  var puff = null;
  function cloudPuff() {
    if (puff) return puff; puff = document.createElement('canvas'); puff.width = puff.height = 256; var g = puff.getContext('2d');
    [[128, 150, 100, 0], [78, 142, 66, 1], [180, 140, 70, 0], [112, 96, 66, 1], [158, 92, 56, 0], [60, 168, 48, 0], [200, 168, 48, 1]].forEach(function (l) { var x = l[0], y = l[1], r = Math.min(l[2], x, y, 256 - x, 256 - y), q = g.createRadialGradient(x, y - r * .45, r * .05, x, y, r);
      q.addColorStop(0, 'rgba(255,255,255,.82)'); q.addColorStop(.5, l[3] ? 'rgba(236,226,255,.5)' : 'rgba(255,242,214,.5)'); q.addColorStop(1, 'rgba(196,176,240,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); });
    return puff;
  }
  // A picture bent into a travelling wave, slice by slice: the dragon swims instead of sliding.
  function swim(c, img, x, y, w, flip, t, amp) {
    if (!ok(img)) return; var h = w * img.naturalHeight / img.naturalWidth, n = 64, sw = img.naturalWidth / n, dw = w / n;
    c.save(); c.translate(x, y); if (flip) c.scale(-1, 1);
    for (var i = 0; i < n; i++) { var u = i / (n - 1), b = 1 - u, k = amp * (.12 + b), p = t * 4.2 - b * 5.5, s = Math.cos(p) * k * 5.5 / w * .8;
      c.save(); c.translate(-w / 2 + (i + .5) * dw, Math.sin(p) * k); c.transform(1, s, 0, 1, 0, 0); c.drawImage(img, i * sw, 0, sw, img.naturalHeight, -dw / 2 - .7, -h / 2, dw + 1.4, h); c.restore(); }
    c.restore();
  }
  function coin(c, x, y, r, spin) {
    c.save(); c.translate(x, y); c.scale(.2 + .8 * Math.abs(Math.cos(spin)), 1);
    c.fillStyle = '#9a5200'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.fillStyle = '#ffd23c'; c.beginPath(); c.arc(0, -r * .07, r * .88, 0, TAU); c.fill();
    c.fillStyle = '#fff3a8'; c.beginPath(); c.arc(-r * .2, -r * .3, r * .42, 0, TAU); c.fill(); c.fillStyle = '#a65c00'; c.fillRect(-r * .2, -r * .2, r * .4, r * .4); c.restore();
  }
  function text(c, s, x, y, px, fill, edge, maxW) {
    c.font = '900 ' + px + 'px "Arial Black",system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; var w = c.measureText(s).width; c.save(); c.translate(x, y); if (maxW && w > maxW) c.scale(maxW / w, maxW / w);
    c.lineJoin = 'round'; c.lineWidth = px * .2; c.strokeStyle = edge; c.strokeText(s, 0, px * .05); var g = c.createLinearGradient(0, -px / 2, 0, px / 2); fill.forEach(function (f, i) { g.addColorStop(i / (fill.length - 1), f); }); c.fillStyle = g; c.fillText(s, 0, 0); c.restore();
  }
  var GOLD = ['#fffbd6', '#ffe06a', '#ff9d0a', '#ffe58a'];
  function rays(c, x, y, r, t, n, col) { c.save(); c.translate(x, y); c.rotate(t); c.fillStyle = col; for (var i = 0; i < n; i++) { c.rotate(TAU / n); c.beginPath(); c.moveTo(0, 0); c.lineTo(r, -r * .07); c.lineTo(r, r * .07); c.fill(); } c.restore(); }

  function play(host, win) {
    load(); var cv = document.createElement('canvas'), H = 720, still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var W = Math.max(960, Math.min(1728, Math.round(720 * (host.clientWidth || 1280) / (host.clientHeight || 720)))); if ((host.clientHeight || 720) > (host.clientWidth || 1280)) { W = 720; H = Math.min(1500, Math.round(720 * host.clientHeight / host.clientWidth)); }
    cv.width = W; cv.height = H; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; host.prepend(cv);
    var c = cv.getContext('2d'), t0 = performance.now(), alive = true, coins = [], last = 0, nextHit = 0, cx = W / 2, cy = H * .43, S = Math.min(1, W / 1000);
    var sums = []; SHARE.reduce(function (a, s, i) { var v = i === 4 ? win.amount : Math.round(win.amount * (a + s)); sums.push(v); return a + s; }, 0);
    var ring = []; for (var i = 0; i < 46; i++) { var a = i / 46 * TAU; ring.push({ a: a, r: .93 + .15 * ((i * 7) % 5) / 5, s: 1.05 + .6 * ((i * 11) % 7) / 7, d: i * 1.7 }); }
    function gush(n, x, y, p) { for (var i = 0; i < n && coins.length < 260; i++) { var a = -Math.PI / 2 + (Math.random() - .5) * 2.5, v = p * (.5 + Math.random() * .8); coins.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: (9 + Math.random() * 11) * S, s: Math.random() * 6, w: 7 + Math.random() * 9 }); } }
    function frame(now) {
      if (!alive || !host.isConnected) return; var t = still ? Math.max(SLAM + 1, (now - t0) / 1000) : (now - t0) / 1000, dt = Math.min(.05, t - last); last = t;
      if (t > END) return; var inn = ease(t / .9), out = ease((t - END + .8) / .8), fr = inn * (1 - out), hitAge = 9, i;
      while (nextHit < 5 && t >= HITS[nextHit]) { if (!still) gush(18 + nextHit * 8, cx, cy + 40 * S, 620 + nextHit * 90); nextHit++; }
      for (i = 0; i < 5; i++) if (t >= HITS[i]) hitAge = t - HITS[i];
      var shake = still ? 0 : Math.max(0, .16 - hitAge) * 60 + (t > SLAM ? Math.max(0, .3 - (t - SLAM)) * 70 : 0);
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.translate(Math.sin(t * 91) * shake, Math.cos(t * 77) * shake);
      var bg = c.createRadialGradient(cx, cy, 40, cx, cy, W * .7); bg.addColorStop(0, 'rgba(120,42,10,' + .72 * fr + ')'); bg.addColorStop(.55, 'rgba(44,8,52,' + .78 * fr + ')'); bg.addColorStop(1, 'rgba(12,2,26,' + .9 * fr + ')'); c.fillStyle = bg; c.fillRect(-40, -40, W + 80, H + 80);
      c.globalAlpha = fr; c.globalCompositeOperation = 'lighter'; rays(c, cx, cy, W * .62, t * .22, 16, 'rgba(255,176,40,.11)'); rays(c, cx, cy, W * .5, -t * .16, 11, 'rgba(255,230,120,.08)'); c.globalCompositeOperation = 'source-over';
      // behind the monk: the electric dragon sweeps across
      if (!still) swim(c, A.edragon, W * (-.35 + 1.75 * cl((t - 1.4) / 3)), H * .4 + Math.sin(t * 1.4) * 70, 620 * S, false, t, 46 * S);
      // the monk drops in, squashes, then bounces with every hit
      if (ok(A.monk) && t > .55) {
        var d = cl((t - .55) / .45), land = t - 1, sq = land > 0 ? Math.exp(-land * 6) * Math.cos(land * 17) * .2 : 0, kick = Math.exp(-hitAge * 7) * .1, mh = 400 * S, mw = mh * A.monk.naturalWidth / A.monk.naturalHeight;
        var glow = c.createRadialGradient(cx, cy, 20, cx, cy, 330 * S); glow.addColorStop(0, 'rgba(255,240,170,' + (.75 + kick * 2) + ')'); glow.addColorStop(1, 'rgba(255,130,0,0)'); c.fillStyle = glow; c.fillRect(cx - 340 * S, cy - 340 * S, 680 * S, 680 * S);
        c.save(); c.translate(cx, cy + mh * .46 - (1 - d * d) * H); c.rotate(Math.sin(t * 2.1) * .035); c.scale(1 + sq + kick, 1 - sq + kick * .7 + Math.sin(t * 3) * .012); c.drawImage(A.monk, -mw / 2, -mh, mw, mh); c.restore();
      }
      // gold burst on every hit
      if (hitAge < .5 && !still) { var u = hitAge / .5; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = fr * (1 - u); var b = c.createRadialGradient(cx, cy + 50 * S, 4, cx, cy + 50 * S, (110 + 280 * u) * S); b.addColorStop(0, '#fffde8'); b.addColorStop(.3, '#ffd34a'); b.addColorStop(1, 'rgba(255,110,0,0)'); c.fillStyle = b; c.fillRect(cx - 420 * S, cy - 360 * S, 840 * S, 840 * S); rays(c, cx, cy + 50 * S, (180 + 360 * u) * S, 1, 22, 'rgba(255,226,120,.5)'); c.restore(); c.globalAlpha = fr; }
      if (t > SLAM && !still && t < END - 1.4 && Math.random() < .75) coins.push({ x: Math.random() * W, y: -30, vx: (Math.random() - .5) * 60, vy: 180 + Math.random() * 200, r: (9 + Math.random() * 12) * S, s: Math.random() * 6, w: 6 + Math.random() * 8 });
      for (i = coins.length - 1; i >= 0; i--) { var k = coins[i]; k.vy += 980 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.s += k.w * dt; if (k.y > H + 40) { coins.splice(i, 1); continue; } coin(c, k.x, k.y, k.r, k.s); }
      // in front of the monk: the Nile serpent comes back the other way
      if (!still) swim(c, A.serpent, W * (1.4 - 1.85 * cl((t - 3) / 3)), H * .67 + Math.sin(t * 1.7) * 34, 760 * S, true, t, 52 * S);
      // clouds: a soft frame that closes in, drifts, then opens again
      var P = cloudPuff(); ring.forEach(function (p) { var far = 1.75 - .75 * fr, x = cx + Math.cos(p.a + Math.sin(t * .3) * .03) * W * .575 * p.r * far + Math.sin(t * .6 + p.d) * 14, y = H / 2 + Math.sin(p.a) * H * .6 * p.r * far + Math.cos(t * .5 + p.d) * 9, s = 250 * p.s * (.94 + .06 * Math.sin(t * .8 + p.d)); c.globalAlpha = fr * .93; c.drawImage(P, x - s * .75, y - s / 2, s * 1.5, s); });
      c.globalAlpha = fr;
      // the counter climbs hit by hit to the amount that was paid
      if (t > 1.1 && t < SLAM + .1) {
        var n = nextHit, from = n > 1 ? sums[n - 2] : 0, to = n ? sums[n - 1] : 0, val = from + (to - from) * ease(hitAge / .55), y0 = cy + 238 * S, pw = 300 * S, ph = 78 * S, pop = 1 + Math.exp(-hitAge * 8) * .14;
        c.save(); c.translate(cx, y0); c.scale(pop * back((t - 1.1) / .3), pop * back((t - 1.1) / .3)); var pl = c.createLinearGradient(0, -ph / 2, 0, ph / 2); pl.addColorStop(0, '#ffe88f'); pl.addColorStop(.5, '#a35a08'); pl.addColorStop(1, '#ffd65c');
        c.fillStyle = pl; c.beginPath(); c.roundRect(-pw / 2 - 7, -ph / 2 - 7, pw + 14, ph + 14, 26); c.fill(); c.fillStyle = '#1d0733'; c.beginPath(); c.roundRect(-pw / 2, -ph / 2, pw, ph, 20); c.fill(); text(c, usd(val), 0, 2, 52 * S, GOLD, '#3b1200', pw - 30); c.restore();
        if (n && hitAge < .7) { c.globalAlpha = fr * (1 - ease((hitAge - .4) / .3)); text(c, '+' + usd(to - from), cx + 165 * S, y0 - 74 * S - hitAge * 70, 40 * S, GOLD, '#4a1500'); c.globalAlpha = fr; }
      }
      // the banner slams in
      if (t > SLAM) {
        var z = t - SLAM, q = still ? 1 : 1 + 1.6 * Math.pow(1 - cl(z / .2), 2) + Math.exp(-z * 7) * Math.sin(z * 26) * .05, bw = Math.min(W * .86, 860 * S + 60), bh = 210 * S, by = H * .66;
        c.save(); c.translate(cx, by); c.scale(q, q); c.globalAlpha = fr * cl(z / .08);
        c.fillStyle = '#6d0710'; [-1, 1].forEach(function (s) { c.beginPath(); c.moveTo(s * bw * .4, -bh * .22); c.lineTo(s * bw * .56, -bh * .1); c.lineTo(s * bw * .51, bh * .2); c.lineTo(s * bw * .57, bh * .52); c.lineTo(s * bw * .38, bh * .42); c.fill(); });
        var rb = c.createLinearGradient(0, -bh / 2, 0, bh / 2); rb.addColorStop(0, '#ff5a3c'); rb.addColorStop(.45, '#c90f1e'); rb.addColorStop(1, '#7d0613'); c.fillStyle = rb; c.strokeStyle = '#ffd873'; c.lineWidth = 7 * S; c.beginPath(); c.moveTo(-bw * .47, -bh * .36); c.quadraticCurveTo(0, -bh * .62, bw * .47, -bh * .36); c.lineTo(bw * .47, bh * .36); c.quadraticCurveTo(0, bh * .12 + bh * .36, -bw * .47, bh * .36); c.closePath(); c.fill(); c.stroke();
        text(c, win.title, 0, -bh * .24, 54 * S, GOLD, '#4a0008', bw * .86); text(c, usd(win.amount), 0, bh * .14, 104 * S, GOLD, '#4a0008', bw * .8); c.restore();
        text(c, 'PAID TO YOUR BALANCE', cx, by + bh * .66, 25 * S, ['#fff', '#ffe9a0'], '#2a0b45');
        if (z < .25 && !still) { c.globalAlpha = .8 * (1 - z / .25); c.fillStyle = '#fff6cf'; c.fillRect(-40, -40, W + 80, H + 80); }
      }
      c.globalAlpha = 1; requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return { stop: function () { alive = false; } };
  }
  window.JackpotScene = { play: play, load: load, seconds: END };
})();
