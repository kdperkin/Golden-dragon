// ============================================================
//  The jackpot scene and the event pop-ups, starring the owner's four characters (assets/jackpots, made from the owner's
//  GIFs by tools/make-jackpot-stars.py): Scarab = minor, Sun Falcon = major, Anubis = grand, Cleopatra = mega.
//  Every play mixes a new way in, new moves, a new backdrop and new lettering, so no two look the same.
//  It shows money the server has already paid. The counter ends on that exact amount, and nothing here pays anything.
//    JackpotScene.play(host, { title, amount, tiers: ['grand'] }) -> { stop }        full screen, own music
//    JackpotScene.event(host, { star, words, amount, big })       -> { stop }        over the game, never blocks a tap
// ============================================================
(function () {
  'use strict';
  var A = {}, SRC = { edragon: 'assets/sprites/edragon.png', serpent: 'assets/sprites/serpent.png', scarab: 'assets/jackpots/scarab.png', falcon: 'assets/jackpots/falcon.png', anubis: 'assets/jackpots/anubis.png', cleopatra: 'assets/jackpots/cleopatra.png' };
  var STAR = { minor: 'scarab', major: 'falcon', grand: 'anubis', mega: 'cleopatra' }, RANK = ['minor', 'major', 'grand', 'mega'];
  // colours: light, middle, dark (lettering edge), glow; and the words shouted on the five hits
  var THEME = {
    scarab: { name: 'SCARAB', c: ['#d8ffd0', '#38e06a', '#05244e', '#2a7bff'], say: ['DIG!', 'GOLD!', 'DEEPER!', 'MORE!', 'TREASURE!'] },
    falcon: { name: 'SUN GOD', c: ['#fffbd0', '#ffc21f', '#0b4a2c', '#ff9a1a'], say: ['RISE!', 'SOAR!', 'BLAZE!', 'SHINE!', 'SUNFIRE!'] },
    anubis: { name: 'ANUBIS', c: ['#ffe9a8', '#e79bff', '#2c0655', '#b03cff'], say: ['AWAKEN!', 'KNEEL!', 'UNSEAL!', 'THE GATES!', 'OPEN!'] },
    cleopatra: { name: 'CLEOPATRA', c: ['#fff6c8', '#ffcf4a', '#7a0b2e', '#19c7c0'], say: ['BOW!', 'DANCE!', 'GLOW!', 'REIGN!', 'ALL HAIL!'] }
  };
  function get(k) { if (!A[k]) { A[k] = new Image(); A[k].decoding = 'async'; A[k].src = SRC[k]; } return A[k]; }
  function load() { for (var k in SRC) get(k); font(); models(); }
  // ---------- The 3D bosses (owner's Meshy models, vendor/boss3d.js) as guests in the jackpot scenes ----------
  // Only those listed in assets/models/index.json. Until one has loaded, the flat art is used, or the guest stays out.
  var CO = { minor: 'Golden toad', major: 'Golden phoenix', grand: 'Lucky monk', mega: 'Golden lucky monk' }, listed = null;
  function models() {
    if (listed) return; listed = [];
    fetch('assets/models/index.json').then(function (q) { return q.ok ? q.json() : []; }).then(function (l) {
      if (!l.length) return; var go = function () { listed = l; l.forEach(function (n) { GDBoss3D.load(n); }); };
      if (window.GDBoss3D) return go(); var e = document.createElement('script'); e.src = 'vendor/boss3d.js'; e.onload = go; document.head.appendChild(e);
    }).catch(function () {});
  }
  // len = body length on screen. dir 1 faces right. Returns false when there is no 3D model to draw.
  function guest(c, name, x, y, len, dir, t, o) {
    var B = window.GDBoss3D; if (!B || listed.indexOf(name) < 0 || B.off || !B.has(name)) return false; o = o || {};
    var im = B.frame(name, 'jackpot:' + name, { t: t * (o.fast || 1.25), dir: dir, flash: o.flash || 0, hop: o.hop }); if (!im) return false; var w = len * 1.42;
    c.save(); c.globalAlpha *= o.a == null ? 1 : o.a; c.translate(x, y); if (o.rot) c.rotate(o.rot); c.drawImage(im, -w / 2, -w / 2, w, w); c.restore(); return true;
  }
  var fontAsked = false;
  function font() { if (fontAsked || !window.FontFace) return; fontAsked = true; try { new FontFace('GDTemple', 'url(assets/fonts/cinzel-decorative-900.woff2)', { weight: '900' }).load().then(function (f) { document.fonts.add(f); glyphs = {}; }).catch(function () {}); } catch (e) {} }
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var ok = function (i) { return i && i.complete && i.naturalWidth > 0; }, TAU = Math.PI * 2;
  var cl = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; }, ease = function (x) { x = cl(x); return x * x * (3 - 2 * x); };
  var back = function (x) { x = cl(x) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; }, usd = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  var HITS = [1.5, 2.25, 3.0, 3.75, 4.5], SLAM = 5.25, END = 9.75, SHARE = [.1, .15, .2, .25, .3];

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

  // One frame of a character. x, y = the middle of the feet; h = height.
  function star(c, name, clock, x, y, h, o) {
    var im = A[name]; if (!ok(im)) return false; o = o || {}; var f = Math.floor(clock / 1.12 * 24) % 24; if (f < 0) f += 24;
    c.save(); c.globalAlpha *= o.a == null ? 1 : o.a; c.translate(x, y - h / 2); if (o.rot) c.rotate(o.rot); c.scale(o.sx == null ? 1 : o.sx, o.sy == null ? 1 : o.sy);
    c.drawImage(im, f % 6 * 440, Math.floor(f / 6) * 440, 440, 440, -h / 2, -h / 2, h, h);
    if (o.white > .02) { c.globalCompositeOperation = 'lighter'; c.globalAlpha *= Math.min(1, o.white); c.drawImage(im, f % 6 * 440, Math.floor(f / 6) * 440, 440, 440, -h / 2, -h / 2, h, h); c.drawImage(im, f % 6 * 440, Math.floor(f / 6) * 440, 440, 440, -h / 2, -h / 2, h, h); }
    c.restore(); return true;
  }
  // Ways in. u 0..1. Each returns where the character is (dx, dy in heights) and its shape; `echo` draws copies on the way.
  var IN = {
    drop: function (u) { return { dy: -(1 - u * u) * 1.9 }; },
    rise: function (u) { return { dy: (1 - ease(u)) * 1.5, sy: .5 + .5 * back(u) }; },
    sling: function (u, s) { return { dx: s * (1 - back(u)) * 2.2, rot: s * (1 - u) * -.5, echo: 4 }; },
    spin: function (u) { var k = back(u); return { sx: k, sy: k, rot: (1 - ease(u)) * TAU * 1.5 }; },
    camera: function (u) { var k = 1 + 3.2 * Math.pow(1 - u, 3); return { sx: k, sy: k, a: cl(u * 3) }; },
    turn: function (u) { return { sx: Math.cos((1 - ease(u)) * Math.PI * 4) * (.4 + .6 * u), sy: .4 + .6 * back(u) }; },
    clones: function (u) { return { fan: (1 - ease(u)) * 1.7 }; },
    portal: function (u) { var k = back(cl((u - .25) / .75)); return { sx: k, sy: k, gate: u }; }
  };
  // Moves, a new one on every hit. k 1..0 as the hit fades.
  var MOVES = {
    punch: function (k) { return { sx: 1 + .24 * k, sy: 1 + .24 * k }; }, squash: function (k) { return { sx: 1 + .3 * k, sy: 1 - .26 * k }; },
    twirl: function (k) { return { sx: Math.cos((1 - k) * TAU) }; }, roll: function (k) { return { rot: ease(1 - k) * TAU }; },
    hop: function (k) { return { dy: -.34 * Math.sin(Math.PI * (1 - k)), sy: 1 + .1 * k }; }, rock: function (k) { return { rot: Math.sin(k * 14) * .3 * k }; },
    split: function (k) { return { fan: .55 * Math.sin(Math.PI * k) }; }, dash: function (k) { return { dx: Math.sin(k * TAU) * .45, echo: 3 }; }
  };
  function mix(a, b) { return { dx: (a.dx || 0) + (b.dx || 0), dy: (a.dy || 0) + (b.dy || 0), rot: (a.rot || 0) + (b.rot || 0), sx: (a.sx == null ? 1 : a.sx) * (b.sx == null ? 1 : b.sx), sy: (a.sy == null ? 1 : a.sy) * (b.sy == null ? 1 : b.sy), a: a.a, fan: (a.fan || 0) + (b.fan || 0), echo: Math.max(a.echo || 0, b.echo || 0), gate: a.gate }; }
  function act(c, name, clock, x, y, h, p, prev, white) {
    var i;
    if (p.gate != null && p.gate < 1) { c.save(); c.translate(x, y - h * .48); c.globalCompositeOperation = 'lighter'; for (i = 0; i < 4; i++) { c.rotate(p.gate * 3 * (i % 2 ? 1 : -1)); c.lineWidth = h * .03; c.strokeStyle = THEME[name].c[3]; c.globalAlpha = 1 - p.gate; c.beginPath(); c.ellipse(0, 0, h * .7 * ease(p.gate * 2) * (1 - i * .16), h * .5 * ease(p.gate * 2) * (1 - i * .1), 0, 0, TAU * .82); c.stroke(); } c.restore(); }
    if (p.fan > .01) for (i = 2; i > 0; i--) { star(c, name, clock, x - p.fan * i * h * .5, y, h * (1 - i * .08), { a: .5 }); star(c, name, clock, x + p.fan * i * h * .5, y, h * (1 - i * .08), { a: .5, sx: -1 }); }
    if (p.echo && prev) for (i = p.echo; i > 0; i--) { var q = prev(i * .045); star(c, name, clock - i * .05, x + q.dx * h, y + q.dy * h, h, { rot: q.rot, sx: q.sx, sy: q.sy, a: .4 / i }); }
    return star(c, name, clock, x + p.dx * h, y + p.dy * h, h, { rot: p.rot, sx: p.sx, sy: p.sy, a: p.a, white: white });
  }
  // Lettering: every letter is its own piece, so each style can throw it around.
  var glyphs = {};
  function glyph(ch, px, th) {
    var key = ch + px + th.c[1], g = glyphs[key]; if (g) return g; var cv = document.createElement('canvas'), c = cv.getContext('2d'), f = '900 ' + px + 'px GDTemple,"Cinzel Decorative",Georgia,serif', pad = px * .34; c.font = f; var w = c.measureText(ch).width;
    cv.width = Math.ceil(w + pad * 2); cv.height = Math.ceil(px * 1.7); c.font = f; c.textBaseline = 'middle'; c.lineJoin = 'round'; var y = cv.height / 2;
    c.lineWidth = px * .30; c.strokeStyle = th.c[2]; c.strokeText(ch, pad, y + px * .05); c.lineWidth = px * .13; c.strokeStyle = '#ffb92e'; c.strokeText(ch, pad, y);
    var q = c.createLinearGradient(0, y - px * .45, 0, y + px * .4); q.addColorStop(0, '#fff'); q.addColorStop(.42, th.c[0]); q.addColorStop(.55, th.c[1]); q.addColorStop(1, th.c[0]); c.lineWidth = px * .035; c.strokeStyle = th.c[2]; c.strokeText(ch, pad, y); c.fillStyle = q; c.fillText(ch, pad, y);
    return glyphs[key] = { cv: cv, w: w, pad: pad };
  }
  var WORDS = {
    slam: function (i, n, t) { var u = cl((t - i * .035) / .16); return { s: 1 + 2.6 * (1 - u) * (1 - u), a: u }; },
    rain: function (i, n, t) { var u = cl((t - i * .05) / .3); return { y: -(1 - back(u)) * 3.2, a: cl(u * 4), r: (1 - u) * (i % 2 ? 1 : -1) }; },
    wave: function (i, n, t) { return { y: Math.sin(t * 9 - i * .7) * .16, a: cl((t - i * .03) / .1), s: .6 + .4 * back(cl((t - i * .03) / .25)) }; },
    scatter: function (i, n, t) { var u = ease(t / .38), a = i * 2.4; return { x: Math.cos(a) * 5 * (1 - u), y: Math.sin(a) * 4 * (1 - u), r: (1 - u) * 6 * (i % 2 ? 1 : -1), a: cl(u * 2) }; },
    flip: function (i, n, t) { var u = cl((t - i * .045) / .35); return { sx: Math.cos((1 - ease(u)) * Math.PI * 3), a: u > 0 ? 1 : 0 }; },
    rubber: function (i, n, t) { var k = Math.exp(-t * 5) * Math.cos(t * 24); return { s: cl(t / .08), sx: 1 + .5 * k, sy: 1 - .5 * k, gap: 1 + .35 * k, a: 1 }; },
    tornado: function (i, n, t) { var u = ease((t - i * .02) / .45), a = (1 - u) * 9 + i; return { x: Math.cos(a) * 3 * (1 - u), y: (1 - u) * 3 + Math.sin(a) * (1 - u), r: (1 - u) * 9, s: .2 + .8 * u, a: cl(u * 3) }; },
    burst: function (i, n, t) { var m = i - (n - 1) / 2, k = back(t / .3); return { x: -m * .8 * (1 - k), s: k, r: m * .5 * (1 - k), a: cl(t / .08) }; }
  };
  function word(c, s, x, y, px, th, style, t, maxW, idle) {
    if (t <= 0) return; px = Math.round(px / 4) * 4; var L = s.toLowerCase().replace(/(^|[ -])(\S)/g, function (m, a, b) { return a + b.toUpperCase(); }).split(''), G = L.map(function (ch) { return glyph(ch, px, th); }), W = G.reduce(function (a, g) { return a + g.w; }, 0), k = Math.min(1, (maxW || 1e9) / W), at = -W / 2, base = c.globalAlpha;
    c.save(); c.translate(x, y); c.scale(k, k);
    for (var i = 0; i < L.length; i++) { var g = G[i], p = WORDS[style](i, L.length, t), mx = (at + g.w / 2) * (p.gap || 1); at += g.w; if (L[i] === ' ' || !(p.a > 0)) continue; var jig = idle ? Math.sin(idle * 5 + i * .8) * .035 : 0, sh = p.s == null ? 1 : p.s;
      c.save(); c.globalAlpha = base * Math.min(1, p.a); c.translate(mx + (p.x || 0) * px, ((p.y || 0) + jig) * px); c.rotate((p.r || 0) + jig); c.scale(sh * (p.sx == null ? 1 : p.sx), sh * (p.sy == null ? 1 : p.sy)); c.drawImage(g.cv, -g.w / 2 - g.pad, -g.cv.height / 2); c.restore(); }
    c.restore();
  }
  // Backdrops, all in the character's colours.
  var BACK = {
    rays: function (c, x, y, R, t, th) { rays(c, x, y, R, t * .3, 16, th.c[3] + '2e'); rays(c, x, y, R * .8, -t * .22, 11, th.c[1] + '26'); },
    tunnel: function (c, x, y, R, t, th) { for (var i = 0; i < 9; i++) { var u = (i / 9 + t * .32) % 1; c.save(); c.translate(x, y); c.rotate(t * .5 + i * .35); c.globalAlpha *= (1 - u) * u * 3; c.lineWidth = 6 + u * 26; c.strokeStyle = i % 2 ? th.c[3] : th.c[1]; c.beginPath(); for (var k = 0; k <= 4; k++) c.lineTo(Math.cos(k * TAU / 4) * R * u * 1.2, Math.sin(k * TAU / 4) * R * u * 1.2); c.stroke(); c.restore(); } },
    spiral: function (c, x, y, R, t, th) { c.save(); c.translate(x, y); c.rotate(t * .8); for (var a = 0; a < 6; a++) { c.rotate(TAU / 6); c.fillStyle = (a % 2 ? th.c[3] : th.c[1]) + '38'; c.beginPath(); c.moveTo(0, 0); for (var i = 0; i <= 14; i++) { var u = i / 14; c.lineTo(Math.cos(u * 2.4) * R * u, Math.sin(u * 2.4) * R * u); } for (i = 14; i >= 0; i--) { u = i / 14; c.lineTo(Math.cos(u * 2.4 + .4) * R * u, Math.sin(u * 2.4 + .4) * R * u); } c.fill(); } c.restore(); },
    signs: function (c, x, y, R, t, th) { rays(c, x, y, R, t * .2, 9, th.c[3] + '24'); for (var i = 0; i < 26; i++) { var u = ((i * .37 + t * (.22 + i % 4 * .05)) % 1), px = x + (((i * .618) % 1) - .5) * R * 2, py = y - R * .62 + u * R * 1.3; sign(c, i % 4, px, py, 15 + i % 3 * 8, th.c[i % 2], Math.sin(u * Math.PI) * .75, t + i); } },
    storm: function (c, x, y, R, t, th) { for (var i = 0; i < 40; i++) { var u = (i * .381 + t * (1.1 + i % 5 * .2)) % 1, a = i * 2.399, r0 = R * (.12 + u * .95); c.globalAlpha = .55 * u; c.strokeStyle = th.c[i % 2 ? 1 : 3]; c.lineWidth = 2 + u * 6; c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * r0 * 1.22, y + Math.sin(a) * r0 * 1.22); c.stroke(); } c.globalAlpha = 1; }
  };
  function sign(c, k, x, y, r, col, a, t) {         // ankh, eye, pyramid, sun
    c.save(); c.globalAlpha *= a; c.translate(x, y); c.rotate(Math.sin(t) * .3); c.strokeStyle = c.fillStyle = col; c.lineWidth = r * .24; c.lineCap = 'round'; c.beginPath();
    if (k === 0) { c.ellipse(0, -r * .55, r * .34, r * .45, 0, 0, TAU); c.moveTo(0, -r * .1); c.lineTo(0, r); c.moveTo(-r * .55, r * .12); c.lineTo(r * .55, r * .12); c.stroke(); }
    else if (k === 1) { c.moveTo(-r, 0); c.quadraticCurveTo(0, -r * .9, r, 0); c.quadraticCurveTo(0, r * .7, -r, 0); c.moveTo(-r * .1, r * .4); c.lineTo(-r * .3, r); c.stroke(); c.beginPath(); c.arc(0, -r * .05, r * .28, 0, TAU); c.fill(); }
    else if (k === 2) { c.moveTo(-r, r * .7); c.lineTo(0, -r * .8); c.lineTo(r, r * .7); c.closePath(); c.stroke(); }
    else { c.arc(0, 0, r * .42, 0, TAU); c.fill(); for (var i = 0; i < 8; i++) { c.rotate(TAU / 8); c.moveTo(r * .62, 0); c.lineTo(r, 0); } c.stroke(); }
    c.restore();
  }
  function stage(host, z) {
    var cv = document.createElement('canvas'), H = 720, hw = host.clientWidth || 1280, hh = host.clientHeight || 720, W = Math.max(960, Math.min(1728, Math.round(720 * hw / hh))); if (hh > hw) { W = 720; H = Math.min(1500, Math.round(720 * hh / hw)); }
    cv.width = W; cv.height = H; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none' + (z ? ';z-index:' + z : ''); return cv;
  }
  var calm = function () { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); };

  // ---------- Pop-ups during play ----------
  var now1 = null;
  function event(host, e) {
    load(); if (now1) now1.stop(); var name = e.star || pick(Object.keys(THEME)), th = THEME[name], cv = stage(host, 40), W = cv.width, H = cv.height, c = cv.getContext('2d'), t0 = performance.now(), alive = true, still = calm(), S = Math.min(1, W / 1000), last = 0, coins = [];
    var side = Math.random() < .5 ? -1 : 1, IN1 = IN[e.big ? pick(Object.keys(IN)) : pick(['sling', 'rise', 'turn', 'spin', 'portal'])], mv = [pick(Object.keys(MOVES)), pick(Object.keys(MOVES))], ws = pick(Object.keys(WORDS)), as = pick(['slam', 'rubber', 'burst', 'flip']), bk = BACK[pick(Object.keys(BACK))], T = e.small ? (e.long ? 2.2 : 1.5) : e.big ? 2.9 : 2.1;
    // big: the middle of the table. Otherwise the character leans in from one side and the words run across the top.
    var h = (e.big ? 330 : 225) * S, x = e.big ? W / 2 : W / 2 + side * W * .27, y = e.big ? H * .665 : H * .56, wx = W / 2, wy = e.big ? H * .165 : e.long ? H * .15 : H * .27; host.appendChild(cv);
    if (e.big && !still) for (var i = 0; i < 34; i++) { var a = -Math.PI / 2 + (Math.random() - .5) * 2.8, v = 380 + Math.random() * 520; coins.push({ x: x, y: y - h * .4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: (8 + Math.random() * 10) * S, s: Math.random() * 6, w: 7 + Math.random() * 9 }); }
    var pose = function (t) { var p = still ? {} : IN1(cl(t / .42), side), m = {}; [[.75, 0], [1.4, 1]].forEach(function (q) { var k = 1 - (t - q[0]) / .5; if (k > 0 && k < 1 && !still) m = MOVES[mv[q[1]]](k); }); return mix(p, m); };
    function frame(now) {
      if (!alive || !host.isConnected) return cv.remove(); var t = (now - t0) / 1000, dt = Math.min(.05, t - last); last = t; if (t > T) { alive = false; if (now1 === me) now1 = null; return cv.remove(); }
      var out = ease((t - T + .3) / .3), fr = 1 - out; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.globalAlpha = fr;
      if (!e.small) {
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = fr * cl(t / .2) * (e.big ? .8 : .5); bk(c, x, y - h * .5, h * (e.big ? 1.15 : .8), t, th); c.restore(); c.globalAlpha = fr;
        act(c, name, t * 1.25, x, y + out * h * .5, h, pose(t), function (d) { return pose(Math.max(0, t - d)); }, t < .42 ? 0 : Math.max(0, .6 - (t - .42) * 4));
      }
      for (var i = coins.length - 1; i >= 0; i--) { var k = coins[i]; k.vy += 1000 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.s += k.w * dt; if (k.y > H + 40) coins.splice(i, 1); else coin(c, k.x, k.y, k.r, k.s); }
      word(c, e.words, wx, wy, (e.big ? 84 : e.small ? 48 : 60) * S, th, still ? 'slam' : ws, still ? 9 : t - .12, W * .72, still ? 0 : t);
      if (e.amount > 0) word(c, money(e.amount), wx, y + 44 * S, 92 * S, th, still ? 'slam' : as, still ? 9 : t - .55, W * .6, 0);
      c.globalAlpha = 1; requestAnimationFrame(frame);
    }
    var me = now1 = { stop: function () { alive = false; cv.remove(); if (now1 === me) now1 = null; } }; requestAnimationFrame(frame); return me;
  }
  // the exact amount, cents only when there are any
  function money(n) { var v = Math.round(n * 100) / 100, d = v % 1 ? 2 : 0; return '$' + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }

  // ---------- Music (tools/make-jackpot-music.py). Plays unless this player has switched sound off. ----------
  var ac = null, tunes = {}, playing = null;
  function wake() { if (!ac) { var K = window.AudioContext || window.webkitAudioContext; if (!K) return; ac = new K(); } if (ac.state === 'suspended') ac.resume().catch(function () {}); }
  ['pointerup', 'touchend', 'keydown'].forEach(function (n) { window.addEventListener(n, wake, { passive: true, capture: true }); });
  document.addEventListener('visibilitychange', function () { if (ac && document.hidden) ac.suspend().catch(function () {}); else if (ac) ac.resume().catch(function () {}); });
  var muted = function () { return !!window.GDSoundOff; };
  function tune(n) { return tunes[n] || (tunes[n] = fetch('assets/audio/' + n + '.mp3').then(function (q) { if (!q.ok) throw 0; return q.arrayBuffer(); }).then(function (b) { return new Promise(function (y, no) { ac.decodeAudioData(b, y, no); }); }).catch(function () { delete tunes[n]; return null; })); }
  function music(n, level) {
    wake(); if (!ac || muted()) return function () {}; if (playing) playing(); var src = null, g = ac.createGain(), asked = performance.now(), done = false; g.gain.value = level || .5; g.connect(ac.destination); duck(true);
    var stop = playing = function () { if (done) return; done = true; if (playing === stop) playing = null; duck(false); try { g.gain.setTargetAtTime(0, ac.currentTime, .06); if (src) src.stop(ac.currentTime + .35); } catch (e) {} };
    tune(n).then(function (b) { if (!b || done || muted()) return stop(); var late = (performance.now() - asked) / 1000; if (late > b.duration - .5) return stop(); src = ac.createBufferSource(); src.buffer = b; src.connect(g); src.onended = stop; src.start(0, late); });      // a late download joins in step with the picture
    return stop;
  }
  function duck(on) { if (window.GDDuck) try { window.GDDuck(on); } catch (e) {} }
  window.GDJackpotMusic = music;

  // ---------- What happens in the fish game (called from game.js and cw-hud.js). Only real events, only paid amounts. ----------
  var BOSS = { 'Nile serpent dragon': ['anubis', 'THE SERPENT RISES!'], 'Golden phoenix': ['falcon', 'PHOENIX FIRE!'], 'Lucky monk': ['cleopatra', 'LUCKY MONK!'], 'Golden lucky monk': ['cleopatra', 'GOLDEN MONK!'], 'Electric blue dragon': ['scarab', 'STORM DRAGON!'], 'Golden toad': ['scarab', 'TOAD OF GOLD!'] };
  var GOD = { anubis: 'ANUBIS AWAKENS!', falcon: 'THE SUN GOD RISES!', cleopatra: 'QUEEN OF THE NILE!', scarab: 'THE SCARAB KING!' };
  var quiet = 0, seen = {}, streak = [];
  var clear = function () { return !document.getElementById('cwJackpot') && !document.hidden; }, table = function () { return document.getElementById('game'); };
  window.GDEvents = {
    // a boss swims in, or a school does
    look: function (fish) { var t = performance.now(), i, f; for (i = 0; i < fish.length; i++) { f = fish[i]; if (!BOSS[f.name] || seen[f.id]) continue; seen[f.id] = 1; if (f.age > 3 || t < quiet || !clear()) continue; quiet = t + 9000; event(table(), f.god ? { star: f.god, words: GOD[f.god], small: true, long: true } : { star: BOSS[f.name][0], words: BOSS[f.name][1] }); music('event-boss', .34); if (window.GDSound) GDSound.say('Boss_Approaching', .7); return; } },
    school: function () { var t = performance.now(); if (t < quiet || !clear()) return; quiet = t + 9000; event(table(), { star: 'falcon', small: true, words: pick(['SCHOOL RUSH!', 'HERE THEY COME!', 'FEAST OF FISH!']) }); },
    // a paid catch: boss, or worth 15 bets or more. The amount is what the server paid.
    win: function (r) {
      if (!r || !(r.points > 0) || !(r.cost > 0) || (r.jackpots && r.jackpots.length) || !clear()) return; var t = performance.now(), m = r.points / r.cost, b = BOSS[r.targetId], god = b && window.GDLastGod && performance.now() - GDLastGod.t < 4000 ? GDLastGod.god : null; streak = streak.filter(function (q) { return t - q < 6000; }); streak.push(t);
      if (m > 1 && (b || m >= 15)) { quiet = t + 6000; streak = []; event(table(), { big: true, star: god || (b ? b[0] : null), words: b ? pick(['BOSS DOWN!', 'BOSS SLAIN!', 'TEMPLE CONQUERED!']) : m >= 50 ? pick(['PHARAOH\u2019S FORTUNE!', 'LEGENDARY!']) : pick(['TREASURE!', 'GOLD OF THE NILE!', 'MIGHTY CATCH!']) }); music('event-win', .42); }
      else if (streak.length >= 3 && t > quiet) { quiet = t + 6000; streak = []; event(table(), { small: true, star: 'scarab', words: 'TRIPLE CATCH!' }); }
    }
  };

  var hex = function (a) { return ('0' + Math.round(cl(a) * 255).toString(16)).slice(-2); };
  function play(host, win) {
    load(); if (now1) now1.stop(); var still = calm(), cv = stage(host), W = cv.width, H = cv.height; host.prepend(cv);
    var tiers = (win.tiers || []).filter(function (k) { return STAR[k]; }).sort(function (a, b) { return RANK.indexOf(b) - RANK.indexOf(a); }), tier = tiers[0] || 'grand', name = STAR[tier], th = THEME[name], title = tiers.length === 1 ? th.name + '\u2019S ' + tier.toUpperCase() + ' JACKPOT' : win.title;
    if (tiers.length === 1 && (name === 'falcon' || name === 'anubis')) title = th.name + ' ' + tier.toUpperCase() + ' JACKPOT';
    var way = pick(Object.keys(IN)), side = Math.random() < .5 ? -1 : 1, keys = Object.keys(MOVES).sort(function () { return Math.random() - .5; }), backs = Object.keys(BACK).sort(function () { return Math.random() - .5; }), styles = Object.keys(WORDS).sort(function () { return Math.random() - .5; });
    var music = window.GDJackpotMusic ? GDJackpotMusic('jackpot-' + tier) : null;
    var c = cv.getContext('2d'), t0 = performance.now(), alive = true, coins = [], last = 0, nextHit = 0, cx = W / 2, cy = H * .43, S = Math.min(1, W / 1000);
    var cents = Math.round(win.amount * 100) % 100 !== 0, usd = function (n) { return cents ? '$' + n.toFixed(2) : '$' + Math.round(n).toLocaleString('en-US'); };
    var sums = []; SHARE.reduce(function (a, s, i) { var v = i === 4 ? win.amount : cents ? Math.round(win.amount * (a + s) * 100) / 100 : Math.round(win.amount * (a + s)); sums.push(v); return a + s; }, 0);
    var ring = []; for (var i = 0; i < 46; i++) { var a = i / 46 * TAU; ring.push({ a: a, r: .93 + .15 * ((i * 7) % 5) / 5, s: 1.05 + .6 * ((i * 11) % 7) / 7, d: i * 1.7 }); }
    function gush(n, x, y, p) { for (var i = 0; i < n && coins.length < 260; i++) { var a = -Math.PI / 2 + (Math.random() - .5) * 2.5, v = p * (.5 + Math.random() * .8); coins.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: (9 + Math.random() * 11) * S, s: Math.random() * 6, w: 7 + Math.random() * 9 }); } }
    function frame(now) {
      if (!alive || !host.isConnected) return; var t = still ? Math.max(SLAM + 1, (now - t0) / 1000) : (now - t0) / 1000, dt = Math.min(.05, t - last); last = t;
      if (t > END) return; var inn = ease(t / .9), out = ease((t - END + .8) / .8), fr = inn * (1 - out), hitAge = 9, i, hitN = -1;
      while (nextHit < 5 && t >= HITS[nextHit]) { if (!still) gush(18 + nextHit * 8, cx, cy + 40 * S, 620 + nextHit * 90); nextHit++; }
      for (i = 0; i < 5; i++) if (t >= HITS[i]) { hitAge = t - HITS[i]; hitN = i; }
      var shake = still ? 0 : Math.max(0, .16 - hitAge) * 60 + (t > SLAM ? Math.max(0, .3 - (t - SLAM)) * 70 : 0);
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.translate(Math.sin(t * 91) * shake, Math.cos(t * 77) * shake);
      var bg = c.createRadialGradient(cx, cy, 40, cx, cy, W * .7); bg.addColorStop(0, th.c[2] + hex(.80 * fr)); bg.addColorStop(.55, 'rgba(44,8,52,' + .78 * fr + ')'); bg.addColorStop(1, 'rgba(12,2,26,' + .9 * fr + ')'); c.fillStyle = bg; c.fillRect(-40, -40, W + 80, H + 80);
      c.globalAlpha = fr; c.globalCompositeOperation = 'lighter'; if (still) rays(c, cx, cy, W * .6, 0, 16, th.c[3] + '2e'); else BACK[backs[hitN < 2 ? 0 : t < SLAM ? 1 : 2]](c, cx, cy, W * .62, t, th); c.globalAlpha = fr; c.globalCompositeOperation = 'source-over';
      // behind the star: the electric dragon sweeps across
      if (!still && t > 1.3 && t < 4.5) { var ex = W * (-.35 + 1.75 * cl((t - 1.4) / 3)), ey = H * .4 + Math.sin(t * 1.4) * 70; if (!guest(c, 'Electric blue dragon', ex, ey, 680 * S, 1, t, { rot: Math.cos(t * 1.4) * .14 })) swim(c, A.edragon, ex, ey, 620 * S, false, t, 46 * S); }
      // the jackpot's own 3D co-star: flies in after the second hit, reacts to every hit, then stays beside the star
      if (t > HITS[1]) { var cu = still ? 1 : back((t - HITS[1]) / .7), hop = tier === 'minor' && !still ? Math.abs(Math.sin(t * 4.2)) : 0;
        guest(c, CO[tier], cx - side * (W * .75 - (W * .75 - 330 * S) * cu), cy - 40 * S - hop * 60 * S + (still ? 0 : Math.sin(t * 1.9) * 16 * S), (tier === 'major' ? 440 : 360) * S, side, t, { flash: still ? 0 : Math.max(0, .5 - hitAge * 2), hop: { up: hop, sq: tier === 'minor' && !still ? Math.max(0, .3 - hop) * 2 : 0 } }); }
      // the star makes an entrance, then a different move on every hit
      if (t > .45) {
        var kick = Math.exp(-hitAge * 7) * .1, mh = 430 * S, glow = c.createRadialGradient(cx, cy, 20, cx, cy, 330 * S); glow.addColorStop(0, th.c[0] + hex(.6 + kick * 3)); glow.addColorStop(.35, th.c[3] + '88'); glow.addColorStop(1, th.c[3] + '00'); c.fillStyle = glow; c.fillRect(cx - 340 * S, cy - 340 * S, 680 * S, 680 * S);
        var pose = function (q) { var m = {}, n = -1, g = 9; for (var z = 0; z < 5; z++) if (q >= HITS[z]) { n = z; g = q - HITS[z]; } if (!still) { if (g < .55 && n >= 0) m = MOVES[keys[n]](1 - g / .55); else if (q > SLAM) m = { dy: -.05 * Math.abs(Math.sin((q - SLAM) * Math.PI / .75)) }; } return mix(still ? {} : IN[way](cl((q - .5) / .6), side), m); };
        for (i = 1; i < tiers.length; i++) act(c, STAR[tiers[i]], t, cx + (i % 2 ? -1 : 1) * (270 + 60 * i) * S * back((t - 1) / .4), cy + mh * .5, mh * .62, mix({}, {}));
        act(c, name, t * (hitAge < .7 ? 1.6 : 1.1), cx, cy + mh * .5, mh, pose(t), function (d) { return pose(t - d); }, still ? 0 : Math.max(0, .9 - hitAge * 6));
      }
      // gold burst on every hit
      if (hitAge < .5 && !still) { var u = hitAge / .5; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = fr * (1 - u); var b = c.createRadialGradient(cx, cy + 50 * S, 4, cx, cy + 50 * S, (110 + 280 * u) * S); b.addColorStop(0, '#fffde8'); b.addColorStop(.3, '#ffd34a'); b.addColorStop(1, 'rgba(255,110,0,0)'); c.fillStyle = b; c.fillRect(cx - 420 * S, cy - 360 * S, 840 * S, 840 * S); rays(c, cx, cy + 50 * S, (180 + 360 * u) * S, 1, 22, 'rgba(255,226,120,.5)'); c.restore(); c.globalAlpha = fr; }
      if (t > SLAM && !still && t < END - 1.4 && Math.random() < .75) coins.push({ x: Math.random() * W, y: -30, vx: (Math.random() - .5) * 60, vy: 180 + Math.random() * 200, r: (9 + Math.random() * 12) * S, s: Math.random() * 6, w: 6 + Math.random() * 8 });
      for (i = coins.length - 1; i >= 0; i--) { var k = coins[i]; k.vy += 980 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.s += k.w * dt; if (k.y > H + 40) { coins.splice(i, 1); continue; } coin(c, k.x, k.y, k.r, k.s); }
      // in front of the star: the Nile serpent comes back the other way
      if (!still && t > 2.9 && t < 6.1) { var sx = W * (1.4 - 1.85 * cl((t - 3) / 3)), sy = H * .67 + Math.sin(t * 1.7) * 34; if (!guest(c, 'Nile serpent dragon', sx, sy, 860 * S, -1, t, { rot: Math.cos(t * 1.7) * -.07 })) swim(c, A.serpent, sx, sy, 760 * S, true, t, 52 * S); }
      // clouds: a soft frame that closes in, drifts, then opens again
      var P = cloudPuff(); ring.forEach(function (p) { var far = 1.75 - .75 * fr, x = cx + Math.cos(p.a + Math.sin(t * .3) * .03) * W * .575 * p.r * far + Math.sin(t * .6 + p.d) * 14, y = H / 2 + Math.sin(p.a) * H * .6 * p.r * far + Math.cos(t * .5 + p.d) * 9, s = 250 * p.s * (.94 + .06 * Math.sin(t * .8 + p.d)); c.globalAlpha = fr * .93; c.drawImage(P, x - s * .75, y - s / 2, s * 1.5, s); });
      c.globalAlpha = fr;
      // the counter climbs hit by hit to the amount that was paid
      if (t > 1.1 && t < SLAM + .1) {
        var n = nextHit, from = n > 1 ? sums[n - 2] : 0, to = n ? sums[n - 1] : 0, val = from + (to - from) * ease(hitAge / .55), y0 = cy + 238 * S, pw = 300 * S, ph = 78 * S, pop = 1 + Math.exp(-hitAge * 8) * .14;
        c.save(); c.translate(cx, y0); c.scale(pop * back((t - 1.1) / .3), pop * back((t - 1.1) / .3)); var pl = c.createLinearGradient(0, -ph / 2, 0, ph / 2); pl.addColorStop(0, '#ffe88f'); pl.addColorStop(.5, '#a35a08'); pl.addColorStop(1, '#ffd65c');
        c.fillStyle = pl; c.beginPath(); c.roundRect(-pw / 2 - 7, -ph / 2 - 7, pw + 14, ph + 14, 26); c.fill(); c.fillStyle = '#1d0733'; c.beginPath(); c.roundRect(-pw / 2, -ph / 2, pw, ph, 20); c.fill(); text(c, usd(val), 0, 2, 52 * S, GOLD, '#3b1200', pw - 30); c.restore();
        if (n && hitAge < .7) { c.globalAlpha = fr * (1 - ease((hitAge - .4) / .3)); text(c, '+' + usd(to - from), cx + 195 * S, y0 - 74 * S - hitAge * 70, 40 * S, GOLD, '#4a1500'); c.globalAlpha = fr; }
      }
      // a word on every hit, each lettered its own way
      if (hitN >= 0 && hitAge < .74 && t < SLAM) { c.globalAlpha = fr * (1 - ease((hitAge - .55) / .19)); word(c, th.say[hitN], cx + (still ? 0 : (hitN % 2 ? 1 : -1) * W * .2), cy - 210 * S + (hitN % 3) * 30 * S, 88 * S, th, still ? 'slam' : styles[hitN], still ? 9 : hitAge, W * .5, 0); c.globalAlpha = fr; }
      // the banner slams in
      if (t > SLAM) {
        var z = t - SLAM, q = still ? 1 : 1 + 1.6 * Math.pow(1 - cl(z / .2), 2) + Math.exp(-z * 7) * Math.sin(z * 26) * .05, bw = Math.min(W * .86, 860 * S + 60), bh = 210 * S, by = H * .66;
        c.save(); c.translate(cx, by); c.scale(q, q); c.globalAlpha = fr * cl(z / .08);
        c.fillStyle = th.c[2]; [-1, 1].forEach(function (s) { c.beginPath(); c.moveTo(s * bw * .4, -bh * .22); c.lineTo(s * bw * .56, -bh * .1); c.lineTo(s * bw * .51, bh * .2); c.lineTo(s * bw * .57, bh * .52); c.lineTo(s * bw * .38, bh * .42); c.fill(); });
        var rb = c.createLinearGradient(0, -bh / 2, 0, bh / 2); rb.addColorStop(0, th.c[3]); rb.addColorStop(.5, th.c[2]); rb.addColorStop(1, '#0c0418'); c.fillStyle = rb; c.strokeStyle = '#ffd873'; c.lineWidth = 7 * S; c.beginPath(); c.moveTo(-bw * .47, -bh * .36); c.quadraticCurveTo(0, -bh * .62, bw * .47, -bh * .36); c.lineTo(bw * .47, bh * .36); c.quadraticCurveTo(0, bh * .12 + bh * .36, -bw * .47, bh * .36); c.closePath(); c.fill(); c.stroke();
        word(c, title, 0, -bh * .25, 56 * S, th, still ? 'slam' : styles[5], still ? 9 : z - .1, bw * .84, still ? 0 : t); text(c, money(win.amount), 0, bh * .14, 104 * S, GOLD, '#4a0008', bw * .8); c.restore();
        text(c, 'PAID TO YOUR BALANCE', cx, by + bh * .66, 25 * S, ['#fff', '#ffe9a0'], '#2a0b45');
        if (z < .25 && !still) { c.globalAlpha = .8 * (1 - z / .25); c.fillStyle = '#fff6cf'; c.fillRect(-40, -40, W + 80, H + 80); }
      }
      c.globalAlpha = 1; requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return { stop: function () { alive = false; if (music) music(); if (window.GDBoss3D) [CO[tier], 'Electric blue dragon', 'Nile serpent dragon'].forEach(function (n) { GDBoss3D.drop('jackpot:' + n); }); } };
  }
  window.JackpotScene = { play: play, event: event, load: load, seconds: END, busy: function () { return !!now1; }, ways: { IN: IN, MOVES: MOVES, WORDS: WORDS, BACK: BACK } };
})();
