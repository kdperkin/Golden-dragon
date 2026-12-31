'use strict';
// Golden Dragon practice slots: PixiJS / WebGL renderer, stacked like the fish table (pixi-layers.js):
//   1 temple background  2 scenery and bubbles  3 light  4 reels and animated creatures  5 win effects  6 HTML interface
(function (root) {
  const P = root.PIXI, S = root.GDSlots, W = 1000, H = 800, CW = 184, CH = 184, RX = 40, RY = 218;
  const view = {};
  const images = {}, textures = {};
  const load = url => images[url] || (images[url] = new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => fail(new Error(url)); i.src = url; }));
  const tex = img => P.Texture.from(img);
  async function art(key) { return textures[key] || (textures[key] = tex(await load(S.artPath(key)))); }
  const fit = (s, w, h) => s.scale.set(Math.min(w / s.texture.width, h / s.texture.height));
  function paint(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return P.Texture.from(c); }
  const radial = stops => paint(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(s => r.addColorStop(s[0], s[1])); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  // The shooting table's own swimming (swim.js): each character is a mesh that bends. All this art faces right.
  const KINDS = { electric_blue_dragon: 'dragon', serpent_royal: 'dragon', phoenix: 'ray', ray: 'ray', turtle: 'turtle', octopus: 'octo', red_guardian: 'lion', cat: 'lion', mummy: 'lion', lucky_buddha: 'toad' };
  const AMOUNT = { monk_gold: .35, monk_red: .35, phoenix_royal: .55, mummy: .6, lucky_buddha: .7, electric_blue_dragon: .6, serpent_royal: .7 };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function alive(key, texture) {
    const S2 = root.GDSwim;
    if (!S2 || !P.MeshPlane) { const s = new P.Sprite(texture); s.anchor.set(.5); return s; }
    const m = new P.MeshPlane({ texture, verticesX: S2.NX, verticesY: S2.NY });
    const data = m.geometry.getAttribute('aPosition').buffer.data;
    m.__ = { key, rest: Float32Array.from(data), bent: new Float32Array(data.length), w: texture.width, h: texture.height };
    m.pivot.set(texture.width / 2, texture.height / 2);
    return m;
  }
  // t: its own swim clock; lively: 1 at rest, more on a win or while the reels spin.
  function swim(m, t, lively) {
    const tile = m.__tile;
    if (tile && !still.matches) { const b = m.geometry.getAttribute('aPosition').buffer; root.GDTiles.warp(b.data, tile.name, t * .9, 0, 0, tile.w, tile.h, lively > 1 ? 1.6 : 1); b.update(); return; }
    const d = m.__; if (!d || still.matches) return;
    const kind = KINDS[d.key] || 'side', amount = Math.min(1, (AMOUNT[d.key] || .75) * lively), buf = m.geometry.getAttribute('aPosition').buffer;
    root.GDSwim.bend(d.rest, d.bent, d.w, d.h, d.w * .9, { kind, swim: t, turn: 0, v: 60, speed: 60, size: 60, age: t }, 1);
    for (let i = 0; i < d.rest.length; i++) buf.data[i] = d.rest[i] + (d.bent[i] - d.rest[i]) * amount;
    buf.update();
  }
  // A framed tile: the gold frame stays still and the picture inside it moves (slot-alive.js).
  function framed(key, texture) {
    const n = root.GDTiles.N, m = new P.MeshPlane({ texture, verticesX: n, verticesY: n });
    m.__tile = { name: key.split('/').pop(), w: texture.width, h: texture.height };
    m.pivot.set(texture.width / 2, texture.height / 2);
    return m;
  }
  function sprite(texture, x, y, parent, props) { const s = new P.Sprite(texture); s.anchor.set(.5); s.position.set(x, y); Object.assign(s, props); parent.addChild(s); return s; }

  view.init = async function (host) {
    const app = new P.Application();
    await app.init({ width: W, height: H, backgroundAlpha: 0, antialias: true, preference: 'webgl', resolution: Math.min(2, root.devicePixelRatio || 1) });
    app.canvas.setAttribute('role', 'img'); host.append(app.canvas);
    const layers = Array.from({ length: 5 }, () => app.stage.addChild(new P.Container()));
    const [ocean, scenery, light, reelsLayer, fx] = layers;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dot = radial([[0, 'rgba(255,255,255,1)'], [.35, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]);
    const bubble = radial([[0, 'rgba(255,255,255,0)'], [.7, 'rgba(180,230,255,.15)'], [.88, 'rgba(210,240,255,.8)'], [1, 'rgba(255,255,255,0)']]);
    const coin = paint(48, 48, g => { g.fillStyle = '#8a5a12'; g.beginPath(); g.arc(24, 24, 23, 0, 7); g.fill(); g.fillStyle = '#ffd45a'; g.beginPath(); g.arc(24, 24, 19, 0, 7); g.fill(); g.strokeStyle = '#fff2b8'; g.lineWidth = 3; g.beginPath(); g.arc(24, 24, 12, 0, 7); g.stroke(); });
    const rayTexture = paint(128, 512, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(255,240,200,.9)'); l.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(52, 0); g.lineTo(76, 0); g.lineTo(w, h); g.lineTo(0, h); g.fill(); });

    const bg = sprite(await art('temple_gold'), W / 2, H / 2, ocean, { tint: 0x8f7bb8 });
    const coverBg = () => bg.scale.set(Math.max(W / bg.texture.width, H / bg.texture.height) * 1.05); coverBg();
    const rings = {}; for (const n of ['green', 'pink', 'blue', 'purple']) rings[n] = await art('fx_' + n + '_ring');
    const chestArt = await art('fx_chest'), burstArt = await art('fx_gold_burst');
    const bubbles = Array.from({ length: 36 }, () => sprite(bubble, Math.random() * W, Math.random() * H, scenery, { alpha: .25 + Math.random() * .5, v: 14 + Math.random() * 40 }));
    bubbles.forEach(b => b.scale.set(.04 + Math.random() * .14));
    const rays = [0, 1, 2].map(i => sprite(rayTexture, 230 + i * 270, -30, light, { blendMode: 'add', alpha: .14 })); rays.forEach(r => { r.anchor.set(.5, 0); r.scale.set(1.7, 1.5); });

    // Cabinet and reels.
    const cabinet = reelsLayer.addChild(new P.Graphics()), inner = reelsLayer.addChild(new P.Container());
    function frame(accent,panel) {
      cabinet.clear().roundRect(RX - 24, RY - 24, CW * 5 + 48, CH * 3 + 48, 30).fill(0x5a3413).roundRect(RX - 17, RY - 17, CW * 5 + 34, CH * 3 + 34, 24).fill(0xf0c566)
        .roundRect(RX - 8, RY - 8, CW * 5 + 16, CH * 3 + 16, 16).fill(0x100a1e).roundRect(RX - 8, RY - 8, CW * 5 + 16, CH * 3 + 16, 16).stroke({ color: accent, width: 4 });
      for (let c = 0; c < 5; c++) cabinet.roundRect(RX + c * CW + 4, RY, CW - 8, CH * 3, 12).fill({ color: panel, alpha: .87 }).stroke({ color: 0x8c6a4a, width: 2 });
    }
    const bulbs = [];
    for (let i = 0; i < 17; i++) for (const y of [RY - 20, RY + CH * 3 + 20]) bulbs.push(sprite(dot, RX + i * (CW * 5) / 16, y, reelsLayer, { blendMode: 'add', phase: i }));
    bulbs.forEach(b => b.scale.set(.17));
    const mask = new P.Graphics().rect(RX, RY, CW * 5, CH * 3).fill(0xffffff); reelsLayer.addChild(mask); inner.mask = mask;
    const reels = Array.from({ length: 5 }, (_, c) => ({ box: inner.addChild(new P.Container()), items: [], anim: null, c }));

    // Guardians over the cabinet corners, title between them.
    const heroes = [140, 860].map(x => { const h = fx.addChild(new P.Container()); h.position.set(x, 106); return h; });
    const style = size => ({ fontFamily: 'Georgia, serif', fontSize: size, fontWeight: '900', fill: 0xffe6a0, stroke: { color: 0x3a1c08, width: 9 }, dropShadow: { color: 0x000000, blur: 6, distance: 5 } });
    const logo = sprite(await art('logo'), W / 2, 76, fx, {}); fit(logo, 400, 152);
    const name = fx.addChild(new P.Text({ text: '', style: style(34) })); name.anchor.set(.5); name.position.set(W / 2, 172);

    const winBox = fx.addChild(new P.Container()), spinners = [], particles = [];
    const banner = fx.addChild(new P.Text({ text: '', style: style(108) })); banner.anchor.set(.5); banner.position.set(W / 2, RY + CH * 1.5); banner.visible = false;
    let theme, winners = [], bannerAt = 0, winAt = 0;
    const centre = (c, r) => [RX + c * CW + CW / 2, RY + r * CH + CH / 2];

    function item(id) {
      const node = new P.Container();
      sprite(dot, 0, 0, node, { tint: P.Color.shared.setValue(theme.accent).toNumber(), alpha: .3, blendMode: 'add' }).scale.set(1.35);
      const key = theme.symbols[id][1], tile = root.GDTiles && P.MeshPlane && key.startsWith('fortune-pack/');
      const body = node.addChild(tile ? framed(key, textures[key]) : alive(key, textures[key]));
      body.scale.set(Math.min((key.includes('/') ? 176 : 164) / textures[key].width, (key.includes('/') ? 174 : 156) / textures[key].height));
      return Object.assign(node, { id, body, size: body.scale.x, phase: Math.random() * 6.28 });
    }
    function fill(reel, ids) {
      reel.box.removeChildren().forEach(n => n.destroy({ children: true }));
      reel.items = ids.map((id, i) => { const n = item(id); n.position.set(RX + reel.c * CW + CW / 2, CH / 2 + i * CH); reel.box.addChild(n); return n; });
      reel.box.y = RY;
    }
    function clearWin() { root.SlotShow?.clear(); winners = []; spinners.length = 0; banner.visible = false; winBox.removeChildren().forEach(n => n.destroy()); }

    view.select = async function (next, board) {
      await Promise.all([...next.symbols.map(s => art(s[1])), ...(next.heroes || []).map(art), art(next.scene)]);
      bg.texture = textures[next.scene]; coverBg();
      heroes.forEach((h, i) => {
        h.removeChildren().forEach(n => n.destroy());
        const key = next.heroes?.[i] || next.symbols[i][1], t = textures[key], body = h.addChild(alive(key, t));
        h.size = [t.width, t.height]; h.scale.set(Math.min(250 / t.width, 160 / t.height)); body.position.set(0, 0);
      });
      theme = next; clearWin(); name.text = next.name.toUpperCase(); name.scale.set(Math.min(1, 470 / (name.width / name.scale.x)));
      const palette=root.SlotShow?.select(next)||{panel:0x3a2159,light:0x8f7bb8};
      bg.tint=palette.light;
      rays.forEach(r=>r.tint=palette.light);
      frame(next.accent,palette.panel); bulbs.forEach(b => b.tint = P.Color.shared.setValue(next.accent).toNumber());
      reels.forEach((reel, c) => fill(reel, board[c]));
      app.canvas.setAttribute('aria-label', next.name + ' reels');
    };
    view.spin = function (current, final) {
      clearWin(); app.canvas.setAttribute('aria-label', 'Reels spinning'); root.GDSound?.spin();
      return Promise.all(reels.map((reel, c) => new Promise(done => {
        const filler = Array.from({ length: reduce ? 0 : 14 + c * 4 }, () => Math.floor(Math.random() * S.SYMBOLS));
        fill(reel, [...final[c], ...filler, ...current[c]]);
        const from = RY - (reel.items.length - 3) * CH; reel.box.y = from;
        reel.anim = { from, t: 0, length: reduce ? .05 : 1 + c * .24, done: () => { fill(reel, final[c]); root.GDSound?.stop(c, c === reels.length - 1); done(); } };
      })));
    };
    function burst(x, y, texture, n, props) {
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 120 + Math.random() * 380; const p = sprite(texture, x, y, fx, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - props.lift, life: 1 + Math.random() * .6, spin: Math.random() * 8 - 4, gravity: props.gravity, tint: props.tint, blendMode: props.blend }); p.scale.set(props.size * (.6 + Math.random())); particles.push(p); }
    }
    view.win = function (result) {
      if (!result.points || document.getElementById('cwJackpot')) return;
      const pictured = root.SlotShow?.win(result.points, result.points, result.label);
      const accent = P.Color.shared.setValue(theme.accent).toNumber(), rows = [...new Set(result.matches.map(m => m[1]))];
      winners = result.matches.map(([c, r]) => reels[c].items[r]);
      for (const row of rows) { const cells = result.matches.filter(m => m[1] === row), a = centre(0, row), b = centre(cells.length - 1, row); const line = winBox.addChild(new P.Graphics().moveTo(a[0], a[1] + 62).lineTo(b[0], b[1] + 62).stroke({ color: accent, width: 10, cap: 'round' })); line.blendMode = 'add'; }
      const ring = rings[theme.id === 'serpent' || theme.id === 'mummy' ? 'green' : theme.id === 'ocean' ? 'blue' : theme.id === 'lion' || theme.id === 'monk' ? 'pink' : 'purple'];
      for (const [c, r] of result.matches) { const [x, y] = centre(c, r); const halo = sprite(ring, x, y, winBox, { blendMode: 'add', alpha: .35 }); fit(halo, CW - 6, CH - 6); spinners.push(halo);
        winBox.addChild(new P.Graphics().roundRect(x - CW / 2 + 8, y - CH / 2 + 8, CW - 16, CH - 16, 16).stroke({ color: 0xfff0a8, width: 6 })); if (!reduce) burst(x, y, dot, 14, { size: .16, gravity: 120, lift: 0, tint: accent, blend: 'add' }); }
      if (result.points >= 25) { const chest = sprite(chestArt, W / 2, RY + CH * 2.45, winBox, {}); fit(chest, 190, 170); }
      for (const h of heroes) { const flare = sprite(burstArt, h.x, h.y, winBox, { blendMode: 'add', alpha: .45 }); fit(flare, 200, 200); spinners.push(flare); }
      if (!reduce) burst(W / 2, RY + CH * 2.2, coin, result.points >= 25 ? 90 : 30, { size: .65, gravity: 700, lift: 330, tint: 0xffffff, blend: 'normal' });
      banner.text = result.label || ((result.points >= 60 ? 'MEGA WIN ' : result.points >= 25 ? 'BIG WIN ' : 'MATCH ') + '+' + result.points); banner.visible = !pictured; bannerAt = 0; banner.scale.set(1); banner.fitScale=Math.min(1,860/banner.width);
    };

    const back = t => { const k = 1.1; t -= 1; return 1 + (k + 1) * t * t * t + k * t * t; };
    let time = 0;
    app.ticker.add(ticker => {
      const dt = Math.min(.05, ticker.deltaMS / 1000); time += dt; winAt += dt;
      if (!reduce) {
        bg.x = W / 2 + Math.sin(time * .17) * 12; bg.y = H / 2 + Math.cos(time * .13) * 8;
        for (const b of bubbles) { b.y -= b.v * dt; b.x += Math.sin(time * 2 + b.v) * .3; if (b.y < -20) b.y = H + 20; }
        rays.forEach((r, i) => { r.rotation = Math.sin(time * .35 + i * 2) * .2; r.alpha = .11 + Math.sin(time * .7 + i) * .05; });
        heroes.forEach((h,i)=>{
          const pop=winners.length?Math.sin(Math.PI*Math.min(1,bannerAt/1.2)):0;
          h.y=106+Math.sin(time*1.7+i*1.4)*6+pop*35;
          h.rotation=(i?1:-1)*pop*.15;
          if(h.size){h.scale.set(Math.min((250+pop*60)/h.size[0],(160+pop*55)/h.size[1]));swim(h.children[0],time*(1+pop)+i*1.9,1+pop*.5);}
        });
      }
      bulbs.forEach(b => b.alpha = reduce ? .8 : .35 + .65 * Math.max(0, Math.sin(time * (winners.length ? 12 : 3) - b.phase * .8)));
      if (!reduce) for (const r of spinners) r.rotation += dt * 1.6;
      for (const reel of reels) {
        const a = reel.anim;
        if (a) { a.t += dt; const k = Math.min(1, a.t / a.length); reel.box.y = a.from + (RY - a.from) * back(k); if (k === 1) { reel.anim = null; a.done(); } }
        for (const n of reel.items) { if (!reduce) { const w = Math.sin(time * 2.4 + n.phase); n.body.y = w * 4; n.body.rotation = Math.sin(time * 1.7 + n.phase) * .035; n.body.scale.set(n.size * (1 + w * .018), n.size * (1 - w * .018)); swim(n.body, time * (winners.includes(n) || a ? 1.7 : 1) + n.phase, winners.includes(n) ? 1.35 : 1); } n.scale.set(winners.includes(n) && !reduce ? 1.06 + Math.sin(time * 9) * .07 : 1); }
      }
      if (banner.visible) { bannerAt += dt; banner.scale.set(banner.fitScale*(reduce ? 1 : back(Math.min(1, bannerAt * 2.4)))); banner.alpha = Math.max(0, Math.min(1, 2.2 - bannerAt)); if (bannerAt > 2.2) banner.visible = false; }
      for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.life -= dt; p.vy += p.gravity * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rotation += p.spin * dt; p.alpha = Math.min(1, p.life); if (p.life <= 0) { particles.splice(i, 1); p.destroy(); } }
    });
  };
  root.GDSlotsView = view;
})(this);
