// The slot win shows (2026-12-31): the owner's kung fu cat, lucky Buddha and jade-gate dragon, cut out of their scenes,
// come together in front of the reels and keep moving (PIXI mesh rigs: heads, paws, claws and jaws bend from their
// joints, tails and ribbons wave, the phoenix flies). Picture only: results, balances and payouts are decided elsewhere.
// The cut-outs and their bend weights are in slots-web/wins/.
(function () {
  'use strict';
  const P = window.PIXI;
  // times = how many times the bet came back. A win that only returns the bet or less is not celebrated.
  const CARDS = [
    { id: 'dragon', from: 60, title: 'MEGA WIN', s: 5.2, coins: 90 },
    { id: 'buddha', from: 25, title: 'BIG WIN', s: 4.4, coins: 60 },
    { id: 'cat', from: 2, title: 'WIN', s: 3.4, coins: 34 }
  ];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const { sin, cos, max, min, PI } = Math;
  const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const ramp = (t, a, b) => clamp((t - a) / (b - a));
  const ease = v => 1 - (1 - v) ** 3;
  const back = v => 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2;                 // overshoots, then settles
  const rnd = (i, k) => { const v = sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

  let app, tex = {}, rig, show_, node, frame, timer, ends = 0;

  const picture = src => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(P.Texture.from(i)); i.onerror = fail; i.src = src; });
  function paint(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size / 2); return P.Texture.from(c); }
  async function load() {
    rig = await (await fetch('slots-web/wins/rig.json')).json();
    const names = Object.entries(rig).flatMap(([id, r]) => ['base', ...r.loose.map(l => l.name)].map(n => id + '-' + n));
    await Promise.all(names.map(async n => { tex[n] = await picture('slots-web/wins/' + n + '.webp'); }));
    tex.coin = paint(96, (g, r) => {
      const fill = g.createRadialGradient(r - 14, r - 16, 4, r, r, r); fill.addColorStop(0, '#fffbd0'); fill.addColorStop(.45, '#ffcf2e'); fill.addColorStop(1, '#b8620a');
      g.fillStyle = fill; g.beginPath(); g.arc(r, r, r - 2, 0, 7); g.fill();
      g.strokeStyle = '#fff0a0'; g.lineWidth = 4; g.beginPath(); g.arc(r, r, r - 10, 0, 7); g.stroke();
      g.fillStyle = '#8a3d00'; g.fillRect(r - 12, r - 12, 24, 24); g.strokeStyle = '#ffe680'; g.strokeRect(r - 12, r - 12, 24, 24);
    });
    tex.star = paint(64, (g, r) => {
      g.translate(r, r); g.fillStyle = '#fff6c8'; g.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * PI / 4, d = i % 2 ? r * .13 : r; g.lineTo(cos(a) * d, sin(a) * d); }
      g.fill();
    });
    tex.glow = paint(256, (g, r) => {
      const fill = g.createRadialGradient(r, r, 0, r, r, r); fill.addColorStop(0, 'rgba(255,238,150,1)'); fill.addColorStop(.4, 'rgba(255,150,30,.55)'); fill.addColorStop(1, 'rgba(255,60,0,0)');
      g.fillStyle = fill; g.fillRect(0, 0, 2 * r, 2 * r);
    });
    const a = new P.Application();
    await a.init({ width: innerWidth, height: innerHeight, backgroundAlpha: 0, antialias: true, autoStart: false, autoDensity: true, resolution: min(devicePixelRatio || 1, 2) });
    app = a;
  }

  // one picture on a bendable grid
  function sheet(texture, r) {
    const mesh = new P.MeshPlane({ texture, verticesX: r.nx, verticesY: r.ny });
    mesh.autoResize = false;
    const buffer = mesh.geometry.getAttribute('aPosition').buffer, rest = new Float32Array(r.nx * r.ny * 2);
    for (let j = 0, i = 0; j < r.ny; j++) for (let c = 0; c < r.nx; c++, i += 2) { rest[i] = c / (r.nx - 1) * r.w; rest[i + 1] = j / (r.ny - 1) * r.h; }
    buffer.data.set(rest); buffer.update();
    return { mesh, rest, buffer };
  }
  // the joints: each bone turns, grows and shifts the points it holds
  function pose(part, bones, t, power) {
    const { rest, buffer } = part, out = buffer.data;
    out.set(rest);
    for (const b of bones) {
      const wave = sin(t * b.speed + b.phase), k = b.beat ? max(0, wave) : wave;
      const turn = b.rot * k * power, grow = 1 + b.scale * (.5 + .5 * k) * power, c = cos(turn) * grow, s = sin(turn) * grow;
      const mx = b.move[0] * k * power, my = b.move[1] * k * power, [px, py] = b.pivot;
      for (let v = 0, i = 0; v < b.w.length; v++, i += 2) {
        const w = b.w[v]; if (!w) continue;
        const x = rest[i] - px, y = rest[i + 1] - py;
        out[i] += w * (x * c - y * s - x + mx); out[i + 1] += w * (x * s + y * c - y + my);
      }
    }
    buffer.update();
  }
  function sway(part, l, t, power) {
    const { rest, buffer } = part, out = buffer.data, [px, py] = l.pivot;
    for (let i = 0; i < rest.length; i += 2) {
      const x = rest[i] - px, y = rest[i + 1] - py;
      if (l.kind === 'flap') {                                                   // wings beat away from the body, the bird bobs
        const beat = sin(t * l.speed - Math.abs(x) / 70);
        out[i] = rest[i] + sin(t * 1.9) * 22 * power;
        out[i + 1] = rest[i + 1] + (beat * Math.abs(x) * l.amp * (y < 40 ? 1 : .35) + sin(t * 2.6) * 18) * power;
      } else {                                                                   // cloth and tail: more swing further from the root
        const d = min(1, Math.hypot(x, y) / 260);
        out[i] = rest[i] + sin(t * l.speed * .6 - d * 3) * l.amp * .45 * d * d * power;
        out[i + 1] = rest[i + 1] + sin(t * l.speed - d * 4.2) * l.amp * d * power;
      }
    }
    buffer.update();
  }

  const gold = () => new P.FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, textureSpace: 'local',
    colorStops: [{ offset: 0, color: '#ffffff' }, { offset: .42, color: '#fff06a' }, { offset: .62, color: '#ffb400' }, { offset: 1, color: '#ff6a00' }] });
  const letters = (text, size, fill) => {
    const t = new P.Text({ text, style: { fontFamily: ['Arial Black', 'Impact', 'system-ui', 'sans-serif'], fontWeight: '900', fontStyle: 'italic', fontSize: size, fill, padding: size * .3,
      stroke: { color: '#6e1200', width: size * .16, join: 'round' }, dropShadow: { color: '#2a0400', distance: size * .09, angle: PI / 2, blur: 2, alpha: .9 } } });
    t.anchor.set(.5); return t;
  };
  const sprite = (texture, blend) => { const s = new P.Sprite(texture); s.anchor.set(.5); if (blend) s.blendMode = blend; return s; };

  // Builds one show; draw(t) puts every piece where it belongs at t seconds.
  function build(card, words) {
    const r = rig[card.id], root = new P.Container();
    const dim = new P.Graphics(), rays = new P.Graphics(), glow = sprite(tex.glow, 'add'), ring = new P.Graphics();
    const hero = new P.Container(), coinsBack = new P.Container(), coinsFront = new P.Container(), stars = new P.Container();
    const plate = new P.Graphics(), title = new P.Container(), flash = new P.Graphics();
    root.addChild(dim, rays, glow, coinsBack, ring, hero, stars, coinsFront, plate, title, flash);
    const loose = r.loose.map(l => ({ l, part: sheet(tex[card.id + '-' + l.name], { ...r, nx: 24, ny: 18 }), box: new P.Container() }));
    const base = sheet(tex[card.id + '-base'], r), body = new P.Container();
    body.addChild(base.mesh); body.pivot.set(r.w / 2, r.h);
    for (const p of loose) { p.box.addChild(p.part.mesh); p.box.pivot.set(r.w / 2, r.h); }
    hero.addChild(...loose.filter(p => p.l.behind).map(p => p.box), body, ...loose.filter(p => !p.l.behind).map(p => p.box));

    const coins = Array.from({ length: card.coins }, (_, i) => { const s = sprite(tex.coin); (i % 3 ? coinsBack : coinsFront).addChild(s); return s; });
    const sparks = Array.from({ length: 26 }, () => { const s = sprite(tex.star, 'add'); stars.addChild(s); return s; });
    for (let i = 0; i < 18; i++) { const a = i * PI / 9; rays.moveTo(0, 0).lineTo(cos(a - .07) * 2000, sin(a - .07) * 2000).lineTo(cos(a + .07) * 2000, sin(a + .07) * 2000).closePath(); }
    rays.fill({ color: 0xffc53d, alpha: .2 }); rays.blendMode = 'add';

    // the amount counts up and ends on exactly what the game shows
    const found = String(words).match(/^(\D*)([\d,]+(?:\.\d+)?)(\D*)$/), value = found ? Number(found[2].replace(/,/g, '')) : 0;
    const places = found?.[2].split('.')[1]?.length || 0;
    const count = v => found && v < 1 ? found[1] + (value * v).toLocaleString('en-US', { minimumFractionDigits: places, maximumFractionDigits: places }) + found[3] : String(words);
    const name = [...card.title].map(ch => { const l = letters(ch === ' ' ? ' ' : ch, 100, gold()); title.addChild(l); return l; });
    const widths = name.map((l, i) => card.title[i] === ' ' ? 40 : P.CanvasTextMetrics.measureText(card.title[i], l.style).width - 6);
    const total = widths.reduce((a, b) => a + b, 0);
    let x = -total / 2; name.forEach((l, i) => { l.homeX = x + widths[i] / 2; x += widths[i]; });
    const amount = letters(String(words), 120, '#ffffff'); title.addChild(amount);

    function draw(t) {
      const W = app.screen.width, H = app.screen.height, T = card.s;
      const out = ramp(t, T - .45, T), gone = 1 - out;
      dim.clear().rect(0, 0, W, H).fill({ color: 0x14020a, alpha: .82 * ramp(t, 0, .2) * gone });
      const scale = min(W * .98 / r.w, H * .70 / r.h), floor = H * .735, cx = W / 2, cy = floor - r.h * scale * .5;
      rays.position.set(cx, cy); rays.rotation = t * .25; rays.alpha = ramp(t, .5, .9) * gone;
      glow.position.set(cx, cy); glow.width = glow.height = max(r.w * scale, r.h * scale) * (1.25 + .08 * sin(t * 6)) * ease(ramp(t, .25, .8)); glow.alpha = .85 * gone;

      // the character springs up from the stage, stretching and landing
      const up = ramp(t, .22, .8), land = ramp(t, .7, 1.25), squash = sin(land * PI * 3) * (1 - land) * .09, breathe = sin(t * 3.2) * .012 * ramp(t, 1.1, 1.4);
      const zoom = 1 + out * out * .5, power = ramp(t, .75, 1.2);
      hero.position.set(cx, floor + (1 - back(up)) * H * .55); hero.alpha = ramp(t, .22, .34) * gone;
      hero.scale.set(scale * zoom * (.35 + .65 * back(up)) * (1 + squash - breathe), scale * zoom * (.35 + .65 * back(up)) * (1 - squash + breathe + (1 - up) * .25 * up * 4));
      pose(base, r.bones, t, power);
      for (const p of loose) {                                                   // loose pieces fly in and join the character
        const come = 1 - back(ramp(t, .45, 1.05));
        p.box.position.set(p.l.enter[0] * come * r.w * .7, p.l.enter[1] * come * r.h * .7); p.box.rotation = come * p.l.enter[0] * .6; p.box.alpha = ramp(t, .45, .6);
        sway(p.part, p.l, t, ramp(t, .5, 1.1));
      }

      const hit = .72;                                                           // the moment everything comes together
      flash.clear().rect(0, 0, W, H).fill({ color: 0xfff3c4, alpha: .8 * (t < hit ? ramp(t, hit - .08, hit) : 1 - ramp(t, hit, hit + .25)) + .5 * out * gone * 3 });
      const wave = ramp(t, hit, hit + .6);
      ring.clear(); if (wave > 0 && wave < 1) ring.circle(cx, cy, wave * max(W, H) * .7).stroke({ color: 0xffe27a, width: 26 * (1 - wave) + 2, alpha: 1 - wave });

      const unit = min(W, H) / 700;
      coins.forEach((s, i) => {
        const size = (22 + 34 * rnd(i, 1)) * unit, spin = cos(t * (5 + 6 * rnd(i, 2)) + i);
        let px, py, alpha = gone;
        if (t < hit) {                                                           // drawn in from the edges
          const a = rnd(i, 3) * 2 * PI, k = ease(ramp(t, rnd(i, 4) * .2, hit));
          px = cx + cos(a) * W * .75 * (1 - k); py = cy + sin(a) * H * .8 * (1 - k); alpha = ramp(t, rnd(i, 4) * .2, hit * .6);
        } else if (i < card.coins / 2) {                                         // burst out and fall
          const u = t - hit, a = -PI / 2 + (rnd(i, 5) - .5) * 3.6, v = (420 + 620 * rnd(i, 6)) * unit;
          px = cx + cos(a) * v * u; py = cy + sin(a) * v * u + 560 * unit * u * u;
        } else {                                                                 // keep raining
          const fall = (t * (.32 + .3 * rnd(i, 7)) + rnd(i, 8)) % 1;
          px = rnd(i, 9) * W + sin(t * 2 + i) * 14; py = -40 + fall * (H + 80); alpha *= ramp(t, hit + .3, hit + .8);
        }
        s.position.set(px, py); s.width = max(2, size * Math.abs(spin)); s.height = size; s.rotation = sin(i + t) * .5; s.alpha = alpha;
      });
      sparks.forEach((s, i) => {
        const beat = (t * (.8 + rnd(i, 1)) + rnd(i, 2)) % 1, turn = Math.floor(t * (.8 + rnd(i, 1)) + rnd(i, 2));
        s.position.set(cx + (rnd(i + turn * 31, 3) - .5) * r.w * scale * 1.05, cy + (rnd(i + turn * 17, 4) - .5) * r.h * scale);
        s.width = s.height = sin(beat * PI) * (20 + 46 * rnd(i, 5)) * unit; s.rotation = beat * 1.6; s.alpha = ramp(t, .9, 1.1) * gone;
      });

      // the words: letters slam in one by one, then the amount counts up
      const fit = min(W * .9 / max(total, 600), H * .24 / 240);
      title.position.set(cx, H * .74 + 64 * fit); title.scale.set(fit); title.alpha = gone;
      const pw = max(total, amount.width) + 130;
      plate.clear();
      const show = back(ramp(t, .8, 1.15));
      if (show > 0) plate.roundRect(cx - pw * fit * show / 2, H * .74 - 6 * fit, pw * fit * show, min(H * .25, 250 * fit) , 46 * fit)
        .fill({ color: 0x9d0712, alpha: .92 * gone }).stroke({ color: 0xffd23f, width: max(3, 9 * fit), alpha: gone });
      name.forEach((l, i) => {
        const k = ramp(t, .9 + i * .06, 1.2 + i * .06);
        l.position.set(l.homeX, -(1 - back(k)) * 220 + sin(t * 7 - i * .7) * 5 * ramp(t, 1.6, 2));
        l.scale.set(1 + (1 - k) * 1.6); l.alpha = ramp(t, .9 + i * .06, 1 + i * .06);
      });
      const counted = ease(ramp(t, 1.15, min(2.4, T - 1.2))), text = count(counted);
      if (amount.text !== text) amount.text = text;
      amount.position.set(0, 116); amount.scale.set((.4 + .6 * back(ramp(t, 1.15, 1.5))) * (1 + .06 * max(0, sin(t * 9)) * ramp(t, 2.4, 2.6))); amount.alpha = ramp(t, 1.15, 1.3);
    }
    return { root, draw, s: card.s };
  }

  function clear() {
    cancelAnimationFrame(frame); clearTimeout(timer);
    if (show_) { app.stage.removeChildren(); show_.root.destroy({ children: true }); show_ = null; }
    node?.remove(); node = null; ends = 0;
  }
  const left = () => max(0, ends - performance.now());
  // words: the amount as the game shows it. Returns true when a show was started.
  function show(times, words) {
    const card = CARDS.find(c => times >= c.from);
    if (!card || times <= 1 || !app || document.hidden || document.getElementById('cwJackpot')) return false;
    clear();
    try {
      app.renderer.resize(innerWidth, innerHeight);
      show_ = build(card, words); app.stage.addChild(show_.root);
      node = document.createElement('div'); node.id = 'winShow'; node.setAttribute('aria-hidden', 'true');
      node.style.cssText = 'position:fixed;inset:0;z-index:60;pointer-events:none;overflow:hidden';
      node.append(app.canvas); document.body.append(node);
      const start = performance.now(), mine = show_;
      ends = start + card.s * 1000;
      if (still.matches) { show_.draw(2.6); app.render(); }                      // reduced motion: one still pose
      else {
        const tick = now => { if (show_ !== mine) return; mine.draw(min(mine.s, (now - start) / 1000)); app.render(); frame = requestAnimationFrame(tick); };
        tick(start);
      }
      timer = setTimeout(clear, card.s * 1000);
      return true;
    } catch (e) { console.warn('win show', e.message); clear(); return false; }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  // at(seconds): hold the running show on one moment (used to record and check it)
  window.SlotWins = { show, clear, left, at: t => { if (show_) { cancelAnimationFrame(frame); clearTimeout(timer); show_.draw(t); app.render(); } }, ready: null };
  if (P) window.SlotWins.ready = load().catch(e => console.warn('win show', e.message));
})();
