// The framed slot tiles move like the characters at the shooting table (owner, 2026-12-31): in Golden Dynasty, and on
// the Golden Dragon Fortune reels (slots-gl.js uses window.GDTiles).
// Picture only: it reads what the page already shows and never changes a reel, a result or a balance.
// The tiles have gold frames, so the frame stays still and only the picture inside it moves.
(function () {
  'use strict';
  const P = window.PIXI, cab = document.getElementById('cab');
  if (!P || matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // the still pictures stay
  const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const sin = Math.sin, N = 22;
  // How each symbol moves: u, v across the tile (0..1), t seconds. Returns [dx, dy] as parts of the tile.
  const MOVES = {
    dragon: (u, v, t) => [.022 * sin(3 * t - v * 9), .038 * sin(3.4 * t - u * 8)],                                  // body wave
    wild: (u, v, t) => [.07 * sin(3.2 * t - v * 10), .006 * sin(3 * t + u * 6)],
    phoenix: (u, v, t) => { const d = Math.abs(u - .45); return [.012 * sin(2 * t + v * 5), -.09 * ss(.06, .36, d) * sin(4.2 * t - d * 4)]; },   // wing beat
    scarab: (u, v, t) => { const d = Math.abs(u - .5); return [0, -.085 * ss(.09, .36, d) * sin(4.6 * t - d * 5)]; },
    koi: (u, v, t) => [.055 * v * sin(5 * t - v * 5), .016 * sin(3 * t + u * 6)],                                   // tail wave
    turtle: (u, v, t) => [.038 * ss(.52, .78, v) * sin(3.2 * t + (u > .5 ? 3.14 : 0)), .032 * ss(.55, .72, u) * ss(.55, .35, v) * sin(1.7 * t)],   // paddles, head nods
    monk: (u, v, t) => [(u - .5) * .06 * sin(2.2 * t), -(.9 - v) * .055 * sin(2.2 * t)],                            // breathes
    jade: (u, v, t) => [.06 * v * sin(2.4 * t - v * 1.5), 0],                                                      // swings on its cord
    bell: (u, v, t) => [.055 * v * sin(2.8 * t), .006 * sin(5.6 * t)],
    lantern: (u, v, t) => [.05 * v * sin(2 * t), 0],
    ingot: (u, v, t) => [(u - .5) * .06 * sin(3 * t), (v - .6) * .07 * sin(3 * t)],
    card: (u, v, t) => [(u - .5) * .025 * sin(2.4 * t), -.028 * sin(2.4 * t)]
  };
  // data: the mesh points to write (N x N); x, y, w, h: where the tile sits; amp: 1 at rest, more on a win.
  function warp(data, name, t, x, y, w, h, amp) {
    const move = MOVES[name] || MOVES.card, tall = name === 'wild';
    for (let j = 0, i = 0; j < N; j++) for (let c = 0; c < N; c++, i += 2) {
      const u = c / (N - 1), v = j / (N - 1);
      const free = ss(.09, .24, u) * ss(.91, .76, u) * ss(tall ? .03 : .09, tall ? .12 : .24, v) * ss(tall ? .84 : .91, tall ? .74 : .76, v);   // 0 on the gold frame
      const [mx, my] = move(u, v, t);
      data[i] = x + (u + mx * amp * free) * w; data[i + 1] = y + (v + my * amp * free) * h;
    }
  }
  window.GDTiles = { N, warp };
  if (!cab) return;
  const app = new P.Application(), textures = {}, views = [];
  const texture = src => {
    if (src in textures) return textures[src];
    textures[src] = null;
    const i = new Image(); i.onload = () => { textures[src] = P.Texture.from(i); }; i.src = src;
    return null;
  };
  (window.FortuneWays?.SYMBOLS || []).concat('wild').forEach(s => texture('slots-web/fortune-pack/' + s + '.webp'));

  app.init({ width: cab.clientWidth || 900, height: cab.clientHeight || 480, backgroundAlpha: 0, antialias: true, preference: 'webgl', autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1) }).then(() => {
    app.canvas.setAttribute('aria-hidden', 'true');
    app.canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:3';
    cab.append(app.canvas);
    const glow = app.stage.addChild(new P.Graphics()), tiles = app.stage.addChild(new P.Container()), air = app.stage.addChild(new P.Graphics());
    const bubbles = Array.from({ length: 22 }, () => ({ x: Math.random(), y: Math.random(), r: .003 + Math.random() * .007, v: .03 + Math.random() * .06 }));
    let time = 0, w = 0, h = 0;
    app.ticker.add(ticker => {
      const dt = Math.min(.05, ticker.deltaMS / 1000); time += dt;
      if (cab.clientWidth !== w || cab.clientHeight !== h) { w = cab.clientWidth; h = cab.clientHeight; app.renderer.resize(w, h); }
      glow.clear();
      cab.querySelectorAll(':scope > .cell').forEach((cell, n) => {
        const img = cell.firstElementChild, src = img.getAttribute('src') || '', tex = src && texture(src);
        let view = views[n];
        if (!view) { const mesh = new P.MeshPlane({ texture: P.Texture.EMPTY, verticesX: N, verticesY: N }); tiles.addChild(mesh); view = views[n] = { mesh, src: '' }; }
        const shown = !!tex && cell.style.display !== 'none';
        view.mesh.visible = shown; img.style.opacity = tex ? '0' : '';
        if (!shown) return;
        if (view.src !== src) {
          view.src = src; view.mesh.texture = tex;
          view.w = tex.width; view.h = tex.height;
        }
        // where the still picture would be (object-fit: contain inside the cell)
        const tall = cell.classList.contains('wildstack'), part = tall ? 1 : .92;
        const k = tall ? cell.clientHeight / view.h : Math.min(cell.clientWidth * part / view.w, cell.clientHeight * part / view.h);
        const hit = cell.classList.contains('hit'), dim = cab.classList.contains('dim') && !hit;
        const pop = hit ? 1.05 + .05 * sin(time * 9) : 1, dw = view.w * k * pop, dh = view.h * k * pop;
        const x = cell.offsetLeft + cell.clientWidth / 2 - dw / 2, y = cell.offsetTop + cell.clientHeight / 2 - dh / 2;
        const name = src.split('/').pop().replace('.webp', '');
        const t = time * (hit ? 1.7 : 1) + n * .73, amp = hit ? 1.6 : 1, buf = view.mesh.geometry.getAttribute('aPosition').buffer, data = buf.data;
        warp(data, name, t, x, y, dw, dh, amp);
        buf.update();
        view.mesh.tint = dim ? 0x8c8c8c : 0xffffff;
        if (hit) glow.roundRect(x - 3, y - 3, dw + 6, dh + 6, 10).stroke({ color: 0xffd35b, width: 4, alpha: .55 + .45 * sin(time * 9) });
      });
      air.clear();
      for (const b of bubbles) {
        b.y -= b.v * dt; if (b.y < -.03) { b.y = 1.03; b.x = Math.random(); }
        air.circle((b.x + .006 * sin(time * 2 + b.v * 90)) * w, b.y * h, b.r * w).stroke({ color: 0xffe9b0, width: 1.2, alpha: .35 });
      }
    });
  }).catch(() => {});   // no WebGL: the still pictures stay
})();
