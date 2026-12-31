// ============================================================
//  Swimming: how every character moves and bends on the CashWorld table (owner, 2026-12-30: "everything flows").
//   1. Steering. Characters have a heading and turn into their path. Face-down art comes in from every side and
//      curves across the table; side-view art crosses left to right or right to left on a rising and falling line.
//   2. Bending. Each character is a mesh. The body follows the curve the head just swam, with a wave that runs down
//      it and grows toward the tail. Rays and birds beat their wings, turtles paddle, tentacles curl, the toad hops.
//   3. Depth. Three depths: deeper ones are smaller, bluer and pass under nearer ones.
//  Display and movement only: no catch, payout or bet is decided here.
// ============================================================
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, cl = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const KIND = { 'Gold ring shark': 'top', 'Silver glow shark': 'top', 'Violet shark': 'top', 'Abyss shark': 'top', 'Violet fish': 'top', 'Ember koi': 'top', 'Glow ray': 'topray', 'Glow turtle': 'topturtle',
    'Glow octopus': 'topocto', 'Golden phoenix': 'bird', 'Azure ray': 'ray', 'Jade turtle': 'turtle', 'Purple octopus': 'octo', 'Nile serpent dragon': 'dragon', 'Electric blue dragon': 'dragon', 'Red guardian': 'lion', 'Golden toad': 'toad' };
  const kindOf = name => KIND[name] || 'side';
  const FREE = new Set(['top', 'topray', 'topturtle', 'topocto', 'bird']);        // art seen from above: may face any way
  const UPRIGHT = new Set(['octo', 'lion', 'toad']);
  // Fish chosen by type number (engine.js): mostly face-down ones.
  const TOPS = [17, 17, 18, 18, 19, 19, 20, 20, 21, 23, 24, 24, 25, 25], SIDES = [0, 1, 2, 3, 4, 7, 8, 9, 10, 11, 22, 29];
  const pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
  const nextFish = r => { if (r() < .7) { const l = LOOKS[pick(MIX, r)]; if (lookReady(l.look)) { next = l; return l.type; } } return plain(r); };
  const plain = r => r() < .88 ? pick(TOPS, r) : pick(SIDES, r);
  const COUNT = 17;                                                     // fewer fish: the bosses are the show (owner, 2026-12-31)
  // About a third of the ordinary fish are scenery: worth nothing, dim and deep, no price, and no shot is ever spent on one
  // (cashworld.js canTarget). A paid shot always goes to a character that can be won.
  const SCENERY = .35;
  // The gods: the owner's animated bosses, centre stage. Each carries the server's price and odds of a boss it already knows.
  const GODS = [{ god: 'anubis', type: 13, art: ['godAnubis'], color: '#b03cff' }, { god: 'falcon', type: 14, art: ['godFalcon', 'godFalcon2'], color: '#ffc21f' }, { god: 'cleopatra', type: 27, art: ['godCleopatra'], color: '#19c7c0' }];
  let godTurn = 0, nextG = null; const STAY = 17;
  const nextGod = () => { for (let i = 0; i < GODS.length; i++) { const g = GODS[(godTurn + i) % GODS.length]; if (g.art.every(lookReady)) { godTurn += i + 1; nextG = g; return g.type; } } return -1; };
  // The owner's reef fish (2026-12-30): extra looks for characters the server already knows, so values and odds are theirs.
  // look: art key. type: number in engine.js. size: drawn size.
  const LOOKS = [{ look: 'reefMandarin', type: 4, size: 81, kind: 'top' }, { look: 'reefTang', type: 2, size: 73, kind: 'top' }, { look: 'reefTrigger', type: 25, size: 85, kind: 'top' },
    { look: 'reefIdol', type: 11, size: 85, kind: 'top' }, { look: 'reefStriped', type: 29, size: 42, kind: 'top' }, { look: 'reefOctopus', type: 10, size: 59, kind: 'topocto' }];
  const MIX = [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 5];                 // the sharpest art most often
  let next = null;
  const lookReady = k => typeof root.GDArtReady === 'function' && root.GDArtReady(k);

  // Places on the temple picture (1600 x 900) where something stands to swim behind.
  const HIDE = [[555, 185], [1090, 185], [380, 170], [1270, 170], [685, 165], [965, 165], [120, 190], [1510, 210], [60, 330], [1555, 390], [70, 570], [1540, 610], [230, 800], [1340, 780], [420, 800]];

  // ---------- 1. Steering ----------
  function enter(f, W, H, r, inside) {
    if (nextG && nextG.type === f.type) {
      const g = nextG; nextG = null; Object.assign(f, { god: g.god, godArt: g.art, color: g.color, giant: true, special: true, monk: false, phoenix: false, size: 152, kind: 'god', depth: 3, dir: 1, turn: 0, swim: 0, pitch: 0, show: 0, h: 0, v: 0, v0: 0, cx: W / 2, side: r() < .5 ? -1 : 1 });
      f.x = f.cx; f.y = 335; return;
    }
    const L0 = next && next.type === f.type ? next : null; next = null; if (L0) { f.look = L0.look; f.size = L0.size; }
    const k = f.kind = L0 ? L0.kind : kindOf(f.name), big = f.giant || f.monk, R = f.size * (f.monk ? 4.2 : f.giant ? 2.8 : 1.7);
    f.depth = big ? 3 : f.special ? 2 : f.school ? 0 : Math.floor(r() * 3);
    if (!big && !f.special && !f.school) f.size *= [.84, 1, 1.14][f.depth];
    if (f.phoenix) f.steady = true;                                    // the phoenix and monk fly level
    if (f.name === 'Nile serpent dragon') f.size *= .8;                // still the longest thing on the table
    if (!big && !f.special && !f.school && r() < SCENERY) { f.decor = true; f.depth = 0; f.size *= .84; }
    f.near = !big && f.depth === 2 && r() < .45;                       // a few swim in front of the scenery; the rest pass behind it
    f.v0 = f.v = f.speed * (FREE.has(k) ? 1.25 : 1.1); f.turn = 0; f.swim = r() * 10; f.w1 = .35 + r() * .4; f.w2 = r() * TAU;
    if (FREE.has(k)) {
      const m = R, side = big ? Math.floor(r() * 2) : r() < .56 ? Math.floor(r() * 2) : 2 + Math.floor(r() * 2), span = .2 + r() * .6;
      if (inside) { f.y = 130 + r() * 440; f.h = r() * TAU; }
      else if (side === 0) { f.x = -m; f.y = H * span; } else if (side === 1) { f.x = W + m; f.y = H * span; }
      else if (side === 2) { f.x = W * span; f.y = -m; } else { f.x = W * span; f.y = H + m; }
      // two or three turning points on the table, then out on the far side
      f.way = Array.from({ length: 2 + Math.floor(r() * 2) }, () => ({ x: W * (.16 + r() * .68), y: H * (.2 + r() * .58) }));
      if (!big && !f.near && r() < .75) { const s = pick(HIDE, r); f.way[Math.floor(r() * f.way.length)] = { x: s[0] / 1600 * W, y: cl(s[1] / 900 * (W * 9 / 16) - (W * 9 / 16 - H) / 2, 40, H - 40) }; }
      const far = inside ? Math.floor(r() * 2) : side < 2 ? 1 - side : Math.floor(r() * 2);
      f.way.push({ x: far ? W + R * 3 : -R * 3, y: H * (.15 + r() * .7), out: true });
      if (!inside) f.h = Math.atan2(f.way[0].y - f.y, f.way[0].x - f.x);
      f.maxTurn = big ? .5 : f.size > 70 ? .75 : 1.15;
    } else { f.baseY = f.y = big ? H * (.36 + r() * .26) : 140 + r() * 430; f.h = f.dir > 0 ? 0 : Math.PI; f.amp = Math.min(big ? 62 : 34 + r() * 46, .42 * f.v0 / f.w1);  if (f.steady) f.amp *= .3; }   // never steeper than a gentle climb
    f.dir = Math.cos(f.h) >= 0 ? 1 : -1;
  }
  function move(f, dt, t) {
    if (f.god) {                                                       // rises in the middle, paces the floor, strikes a pose, goes
      const a = f.age, on = ss(0, .55, a) * (1 - ss(STAY - .5, STAY, a)), w = ss(.8, 3, a), x0 = f.x; f.show = on * (1 + .18 * Math.sin(Math.min(1, a / .55) * Math.PI));
      f.x = f.cx + f.side * Math.sin((a - .8) * .5) * W0() * .17 * w; f.y = 335 + Math.sin(a * 1.0) * 22 * w - Math.abs(Math.sin(a * 2.8)) * 9 * w; f.pitch = cl((f.x - x0) / Math.max(1e-4, dt) / 900, -.12, .12) + Math.sin(a * 2.8) * .035; f.swim += dt; return;
    }
    const x0 = f.x, y0 = f.y;
    if (f.way) {
      let w = f.way[0]; const near = Math.max(90, f.size * 1.3);
      if (!w.out && Math.hypot(w.x - f.x, w.y - f.y) < near) { f.way.shift(); w = f.way[0]; }
      let d = Math.atan2(w.y - f.y, w.x - f.x) + Math.sin(f.age * f.w1 + f.w2) * .34 - f.h; d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
      f.turn += (cl(d * 1.1, -f.maxTurn, f.maxTurn) - f.turn) * Math.min(1, dt * 2.2);
      f.h += f.turn * dt;
      f.v = f.v0 * (1 + .3 * Math.sin(f.age * .9 + f.w2) - .22 * Math.min(1, Math.abs(f.turn)));      // glides, then kicks; eases into turns
      f.x += Math.cos(f.h) * f.v * dt; f.y += Math.sin(f.h) * f.v * dt;
      const c = Math.cos(f.h); if (Math.abs(c) > .2) f.dir = c > 0 ? 1 : -1;
    } else if (f.school) {
      const p = f.age * 1.15 + f.schoolPhase; f.x += f.dir * f.speed * dt; f.y = f.schoolBaseY + Math.sin(p) * 52; aim(f, x0, y0, dt);
    } else {
      const s = f.age * f.w1; f.v = f.v0 * (1 + .22 * Math.sin(f.age * 1.1 + f.w2)); f.x += f.dir * f.v * dt;
      f.y = f.baseY + (Math.sin(s + f.w2) - Math.sin(f.w2)) * f.amp + (Math.sin(s * 2.3 + f.w2 * 2) - Math.sin(f.w2 * 2)) * f.amp * .15;
      if (f.kind === 'toad') f.y -= hop(f.age).up * f.size * .55;
      aim(f, x0, y0, dt);
    }
    f.y = f.way ? f.y : cl(f.y, 105, 625);
    f.vy = (f.y - y0) / Math.max(1e-4, dt);
    f.swim += dt * (.55 + .75 * f.v / Math.max(30, f.v0));
  }
  function aim(f, x0, y0, dt) {                                   // heading and turn rate from the path just swum
    if (dt <= 0) return; const p = cl(Math.atan2(f.y - y0, Math.abs(f.x - x0) + 1e-5), -.75, .75), h = f.dir > 0 ? p : Math.PI - p, old = f.pitch ?? 0;
    f.pitch = old + (p - old) * Math.min(1, dt * 6); f.turn += (cl((f.pitch - old) / dt, -1, 1) - f.turn) * Math.min(1, dt * 4); f.h = h; f.v = f.v || f.speed;
  }
  const W0 = () => root.GD_W || 1280;
  const gone = (f, W, H) => { if (f.god) return f.age > STAY; const m = f.size * (f.monk ? 5 : f.giant ? 3.2 : 2.4) + 40; return f.age > 1.5 && (f.x < -m || f.x > W + m || f.y < -m || f.y > H + m); };
  // crouch, leap, land
  function hop(age) { const c = (age / 1.7) % 1; if (c < .22) return { up: 0, sq: ss(0, .18, c) * (1 - ss(.17, .22, c)) }; if (c < .7) { const u = (c - .22) / .48; return { up: Math.sin(u * Math.PI), sq: -.55 * Math.sin(u * Math.PI) }; } const u = (c - .7) / .3; return { up: 0, sq: .8 * Math.sin(Math.min(1, u * 1.6) * Math.PI) * (1 - u) }; }

  // ---------- 2. Bending ----------
  // A wing beat seen from above, in picture units (0..1, head at the right). s runs out along the wing, c along the body.
  // The shoulder swings the whole wing back and forward; the tip follows late, so the wing curls like in flight.
  const BEAT = 3.5;
  function wing(u, v, t, out) {
    const w = t * BEAT, mid = .49, side = v < mid ? -1 : 1, d = Math.abs(v - mid), on = ss(.045, .13, d) * ss(.33, .45, u);
    const swing = Math.sin(w), late = Math.sin(w - 1.05), s = Math.max(0, d - .07), c = u - .6, n = 5; let x = 0, y = 0, a = 0;
    for (let i = 0; i < n; i++) { a = -.12 + .62 * swing + (s * (i + .5) / n) * 2.5 * late; x += Math.sin(a) * s / n; y += Math.cos(a) * s / n; }
    const lift = 1 - .1 * (.5 + .5 * Math.cos(w)), wx = .6 + x + c * Math.cos(a * .8), wy = mid + side * (.07 + y * lift - c * Math.sin(a * .8) * .75);
    const tail = ss(.44, .04, u) * (1 - on);
    // body, head and tail stay straight; the tail only fans open and shut a little with the beat
    out[0] = u + (wx - u) * on;
    out[1] = v + (wy - v) * on + tail * (v - .5) * .07 * Math.sin(w);
  }
  const NX = 24, NY = 10, sx = new Float32Array(NX), sy = new Float32Array(NX), sc = new Float32Array(NX), sn = new Float32Array(NX), sz = new Float32Array(NX);
  /** rest: the mesh's rest points; out: where to write; w,h: frame size; L: body length in the frame; f: the character; k: screen scale. */
  function bend(rest, out, w, h, L, f, k) {
    if (f.kind === 'bird') { const o = [0, 0], lag = cl(-(f.turn || 0) * .25, -.2, .2); for (let i = 0; i < rest.length; i += 2) { wing(rest[i] / w, rest[i + 1] / h, f.swim, o); const b = cl(.5 - o[0], 0, .6); out[i] = o[0] * w; out[i + 1] = (o[1] - lag * b * b * 1.6) * h; } return; }
    const t = f.swim, kind = f.kind, size = f.size, free = FREE.has(kind), dragon = kind === 'dragon';
    if (dragon || kind === 'bird') L = w * .95;                       // these fill the whole frame
    const fast = kind === 'top' || kind === 'side' ? cl(9.5 - size * .045, 4.2, 9) : dragon ? 3.4 : kind === 'topray' || kind === 'ray' ? 3 : kind === 'bird' ? 3.4 : 3.6;
    const wt = t * fast, a0 = dragon ? .3 : .34;
    // How far the body still points along the old path: turn rate x the time the body takes to pass a point.
    const lag = cl(-(f.turn || 0) * L * k / Math.max(28, f.v || f.speed), -1.15, 1.15);
    const flat = kind === 'side' || kind === 'turtle' || kind === 'ray', da = w / L / (NX - 1), aOf = i => .5 - (i / (NX - 1) - .5) * w / L;     // 0 = nose, 1 = tail
    let x = 0, y = 0, z = 0, i0 = Math.round((.5 - (a0 - .5) * L / w) * (NX - 1));
    const at = i => {
      const a = aOf(i), b = cl(a, 0, 1.15); let p = lag * (b - a0), yaw = 0;
      if (dragon) p += (.05 + .36 * Math.min(1, b * 1.35)) * Math.sin(wt - b * 8.2);
      else if (kind === 'top') p += (.035 + .62 * b * b) * Math.sin(wt - b * 4.4);
      else if (kind === 'topray') p += .5 * ss(.62, 1.1, b) * Math.sin(wt * 1.3 - b * 6);
      else if (kind === 'bird') p += .24 * ss(.5, 1.1, b) * Math.sin(wt * .8 - b * 5);
      else if (kind === 'side') { yaw = (.07 + 1.02 * b * b) * Math.sin(wt - b * 3.6); p += .05 * b * Math.sin(wt * .5 - b * 3); }
      else if (kind === 'turtle') yaw = .1 * Math.sin(wt * .5);
      else if (kind === 'topturtle') p *= .25;
      return [p, yaw];
    };
    const walk = (i, step) => { x = y = z = 0; for (let j = i0; j >= 0 && j < NX; j += step) { const [p, yaw] = at(j); if (j !== i0) { const d = step * w / (NX - 1), c = Math.cos(yaw); x += d * c * Math.cos(p); y += d * c * Math.sin(p); z += d * Math.sin(yaw); } sx[j] = x; sy[j] = y; sz[j] = z; sc[j] = Math.cos(p); sn[j] = Math.sin(p); } };
    walk(i0, 1); walk(i0, -1);
    const px = i0 / (NX - 1) * w, hp = kind === 'toad' ? hop(f.age) : null;
    for (let i = 0, n = 0; i < rest.length; i += 2, n++) {
      const col = n % NX, u = rest[i] / w, lat0 = rest[i + 1] - h / 2, q = Math.abs(lat0) / (h / 2), a = aOf(col), sgn = lat0 < 0 ? -1 : 1; let lat = lat0, X, Y, cx = rest[i] - w / 2;
      if (kind === 'topocto' || kind === 'octo') {
        const r = Math.hypot(cx, lat0), R = L * .55, m = cl(r / R, 0, 1.3), an = Math.atan2(lat0, cx), pulse = Math.sin(wt), arm = ss(.32, 1, m);
        const b = an + arm * (.26 * Math.sin(wt * 1.1 - m * 3.4 + 2 * an) + .12 * Math.sin(wt * .7 + 3 * an)) + (free ? lag * .22 * arm : 0), rr = r * (1 + arm * .13 * pulse - (1 - arm) * .05 * pulse);
        out[i] = w / 2 + Math.cos(b) * rr; out[i + 1] = h / 2 + Math.sin(b) * rr; continue;
      }
      if (kind === 'topturtle' || kind === 'turtle') {
        const m = Math.hypot(cx / (L * .5), lat0 / (h * .42)), arm = ss(.56, 1, m) * (kind === 'turtle' ? .55 : 1), front = cx > 0 ? 1 : -.75, head = kind === 'topturtle' ? ss(.55, .8, cx / (L * .5)) * (1 - ss(.25, .6, q)) : ss(.45, .7, cx / (L * .5)) * (1 - ss(.5, .9, lat0 / (h * .5)));
        const s = Math.sin(wt * 1.15 + (cx > 0 ? 0 : 1.9)), th = arm * (1 - head) * .42 * s * sgn * front + head * lag * .4, c1 = Math.cos(th), s1 = Math.sin(th), pull = 1 - arm * (1 - head) * .14 * (.5 + .5 * Math.cos(wt * 1.15));
        out[i] = w / 2 + (cx * c1 - lat0 * s1) * pull; out[i + 1] = h / 2 + (cx * s1 + lat0 * c1) * pull; continue;
      }
      if (kind === 'ray') { const m = cl(Math.abs(cx) / (L * .62), 0, 1.2), fl = Math.sin(wt - m * 1.5); out[i] = w / 2 + cx * (1 - .1 * m * (.5 + .5 * Math.cos(wt - m * 1.5))); out[i + 1] = rest[i + 1] - h * .3 * Math.pow(m, 1.7) * fl + h * .05 * fl; continue; }
      if (kind === 'lion') { const leg = ss(.6, .95, rest[i + 1] / h), fr = u > .5 ? 0 : 2.4, g = Math.sin(wt * 1.5 + fr), pit = .07 * Math.sin(wt * 1.5 + .8); out[i] = rest[i] + leg * w * .075 * g - lat0 * pit; out[i + 1] = rest[i + 1] - leg * h * .05 * Math.max(0, Math.cos(wt * 1.5 + fr)) + cx * pit - Math.abs(Math.sin(wt * .75)) * h * .045 + (u < .28 ? Math.sin(wt * 2 - u * 9) * h * .04 * (1 - u / .28) : 0); continue; }
      if (kind === 'toad') { const s = hp.sq, up = 1 - rest[i + 1] / h, fire = ss(.62, 1, up); out[i] = w / 2 + cx * (1 + .13 * s) + fire * Math.sin(f.age * 7 + up * 9 + u * 6) * w * .012; out[i + 1] = h - (h - rest[i + 1]) * (1 - .15 * s); continue; }
      let row = 0;
      if (kind === 'top' && f.look) {                                   // front fins row on their hinge; the rear pair and tail follow
        const fin = ss(.4, .56, q) * ss(.3, .22, Math.abs(u - .59)), th = fin * (.12 + .42 * Math.sin(wt * .55 + (sgn > 0 ? .35 : 0)) + (f.turn || 0) * sgn * .35), hx = .665 * w - rest[i], hy = Math.abs(lat0) - .4 * h / 2;
        const c1 = Math.cos(th), s1 = Math.sin(th), nx = hx * c1 + hy * s1, ny = hy * c1 - hx * s1; row = fin > .001 ? hx - nx : 0; if (fin > .001) lat = sgn * (.4 * h / 2 + ny) * (1 - .1 * fin * (.5 + .5 * Math.cos(wt * .55)));
        lat *= 1 + (f.turn || 0) * sgn * .1;                            // leans into the turn
      } else if (kind === 'top') lat *= 1 - .2 * ss(.35, 1, q) * (.5 + .5 * Math.sin(wt * .5 + a * 5 + (sgn > 0 ? .5 : 0)));                                    // side fins open and fold
      let fx = row;
      if (kind === 'topray') { const z1 = Math.sin(wt - q * 1.5 - a); lat *= 1 - .3 * Math.pow(q, 1.2) * (.5 + .5 * z1); fx = -L * .085 * Math.pow(q, 1.5) * Math.cos(wt - q * 1.5 - a); }
      if (kind === 'bird') { const z1 = Math.sin(wt - q * 1.25), wing = ss(.16, .9, q) * ss(1.02, .72, a); lat *= 1 - .36 * wing * (.5 + .5 * z1); fx = -L * .15 * wing * q * Math.cos(wt - q * 1.25); lat *= 1 + .06 * wing * Math.sin(wt * 2 - q * 2); }
      if (kind === 'side') { lat *= 1 + sz[col] / L * .5; fx = -Math.pow(q, 1.6) * L * .05 * (1 + Math.sin(wt * .8 - q * 2.2 + a * 3)); }                // tail comes nearer and goes away; top and bottom fins trail
      if (dragon) fx = Math.sin(wt * 1.6 - a * 12 + q * 2) * q * L * .008;
      X = px + sx[col] - sn[col] * lat + fx * sc[col]; Y = h / 2 + sy[col] + sc[col] * lat + fx * sn[col];
      out[i] = X; out[i + 1] = Y;
    }
  }
  root.GDSwim = { GODS, STAY, nextGod, enter, move, gone, bend, wing, BEAT, kindOf, nextFish, LOOKS, hop, FREE, UPRIGHT, COUNT, NX, NY };
  if (typeof module !== 'undefined') module.exports = root.GDSwim;
})(typeof window !== 'undefined' ? window : globalThis);
