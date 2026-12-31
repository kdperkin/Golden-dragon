'use strict';
// ============================================================
//  Golden Dragon — CashWorld mode (real-money play on the CashWorld arcade backend).
//  Turned on when the arcade opens the game with the player's session (?token=…, from /play-dragon).
//  - Balance is the player's CashWorld balance (same wallet as Galaxy Raid), refreshed every few seconds.
//  - Every shot goes to POST /api/dragon/shot: the server charges the bet and decides the win with the owner's
//    payout mode, pace limits and caps (same engine as Galaxy Raid). The game only shows the catch that was paid.
//  - Bets: the server's ladder (25 cents to $100). 1 point = $1, kept to the cent.
//  - Add Funds uses the CashWorld cashier (load request, approved by an admin).
//  Opened without a CashWorld session, the game stays in its practice mode.
// ============================================================
(function () {
  const qs = new URLSearchParams(location.search);
  let token = qs.get('token');
  const API = (qs.get('api') || 'https://cashworld-backend-production.up.railway.app').replace(/\/$/, '');
  const ARCADE = 'https://www.cashworldarcade.com';
  try {
    if (token) { sessionStorage.setItem('cwToken', token); history.replaceState(null, '', location.pathname); }
    else token = sessionStorage.getItem('cwToken');
  } catch {}

  const CW = window.CW = {
    pending: !!token, active: false, API,
    balance: 0, won: 0, spent: 0, last: 0, lastAt: -1e9,
    ladder: [1, 2, 3, 5, 10, 15, 20, 30, 50, 100], betIdx: 0,
    inflight: 0, username: '', zeroPrompted: false,
  };
  if (!token) return;

  const $ = id => document.getElementById(id);
  const money = n => { const v = Math.round((n || 0) * 100) / 100, c = v % 1 ? 2 : 0; return '$' + v.toLocaleString('en-US', { minimumFractionDigits: c, maximumFractionDigits: c }); };
  const bet = () => CW.ladder[Math.min(CW.betIdx, CW.ladder.length - 1)];

  async function api(path, opts = {}) {
    const r = await fetch(API + path, {
      ...opts,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, ...(opts.headers || {}) },
    });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401 && !opts.retried && window.CWAuth) {
      const fresh = await CWAuth.refresh();   // access tokens are short; get a new one and repeat the call once
      if (fresh) { token = fresh; return api(path, { ...opts, retried: true }); }
    }
    if (r.status === 401) { expired(); throw Object.assign(new Error('Signed out'), { code: 'SIGNED_OUT' }); }
    if (!r.ok) throw Object.assign(new Error(data.message || 'Something went wrong. Try again.'), { code: data.error, status: r.status });
    return data;
  }

  CW.api = api;

  // ---------- Banner shown when the session is missing or expired ----------
  function blocker(title, text) {
    let el = $('cwBlock');
    if (!el) {
      el = document.createElement('div');
      el.id = 'cwBlock';
      el.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-items:center;background:#000c;font:600 16px system-ui;color:#ffe9c4;text-align:center';
      document.body.appendChild(el);
    }
    el.innerHTML = '';
    const box = document.createElement('div');
    box.style.cssText = 'max-width:420px;padding:28px;border:2px solid #e8b44c;border-radius:16px;background:#2a1530';
    const h = document.createElement('h2'); h.textContent = title; h.style.cssText = 'margin:0 0 10px;color:#ffd45d';
    const p = document.createElement('p'); p.textContent = text;
    const a = document.createElement('a'); a.href = ARCADE; a.textContent = 'Back to CashWorld Arcade';
    a.style.cssText = 'display:inline-block;margin-top:14px;padding:10px 18px;border-radius:10px;background:#e8b44c;color:#2a1530;text-decoration:none;font-weight:800';
    box.append(h, p, a); el.appendChild(box);
  }
  function expired() {
    CW.active = false;
    try { sessionStorage.removeItem('cwToken'); } catch {}
    if (window.CWAuth) CWAuth.showLogin('Your session ended. Please sign in again.');
    else blocker('Please sign in again', 'Your CashWorld session ended.');
  }

  // ---------- Balance ----------
  async function refreshBalance() {
    try {
      const me = await api('/api/cashier/me');
      if (typeof me.balance === 'number' && CW.inflight === 0) CW.balance = me.balance;
      if (me.username) CW.username = me.username;
      if (CW.balance >= bet()) CW.zeroPrompted = false;
      else if (CW.active && !CW.zeroPrompted && CW.inflight === 0) { CW.zeroPrompted = true; openFunds(true); }
    } catch {}
  }

  // ---------- Shots ----------
  // Value of each character on screen, as a multiple of the bet, used only to pick which fish shows a paid catch.
  const baseMult = f => Math.max(2, Math.round((f.points || 20) / 10));

  function pickFish(mult, aim) {
    const list = game.fish.filter(f => !f.cwClaimed);
    if (!list.length) return null;
    let best = null, bestScore = Infinity;
    for (const f of list) {
      const b = baseMult(f);
      let s = Math.abs(Math.log(b / mult));
      if (f.giant || f.monk) s += mult >= 100 ? -2 : 10;          // big characters show jackpot-size wins (100x+) only
      if (b > mult * 1.6) s += 3;                                 // never show a small win on a big character
      s += Math.hypot(f.x - aim.x, f.y - aim.y) / 500;            // prefer the fish near the shot
      if (s < bestScore) { bestScore = s; best = f; }
    }
    return best;
  }

  // ---------- Target-based catches ----------
  // When the server supports it (config.targetCatch), each shot names the character it was fired at. The server rolls
  // the catch against that character's value (small ones fall often, big ones rarely, same payback) and the catch is
  // shown on that same character. A health bar drops on every hit that does not catch; it only empties on a catch
  // the server confirmed. The browser never decides a win.
  const alive = f => !!f && game.fish.includes(f) && !f.cwClaimed;
  const canTarget = f => alive(f) && !f.decor && CW.targets && CW.targets[f.name] > 0;

  // The character a shot will reach: the laser goes to the one nearest the aim point; a bullet to the first one on its path.
  function aimedFish(aim, useLaser) {
    if (!CW.targets) return null;
    const pool = game.fish.filter(canTarget);
    if (!pool.length) return null;
    const near = () => pool.reduce((a, f) => !a || Math.hypot(f.x - aim.x, f.y - aim.y) < Math.hypot(a.x - aim.x, a.y - aim.y) ? f : a, null);
    // Touched: the shot is at the character the player sees under the finger, judged by its drawn shape (bent body, wings
    // and tail). Two at the same spot: the one drawn on top. Just off a body: the closest body.
    if (window.GDPixi && GDPixi.active && GDPixi.touch) {
      const hits = pool.map(f => ({ f, d: GDPixi.touch(f, aim.x, aim.y) })), on = hits.filter(h => h.d === 0);
      if (on.length) return on.reduce((a, h) => GDPixi.over(h.f, a.f) ? h : a).f;
      const close = hits.reduce((a, h) => h.d < a.d ? h : a); if (close.d < 70 || useLaser) return close.f;
    }
    if (useLaser) return near();
    // Tapped right on a character: the shot is at that one. A small one wins over a giant it is swimming across.
    const under = pool.filter(f => Math.hypot(f.x - aim.x, f.y - aim.y) < Math.max(34, f.size * 0.6));
    if (under.length) return under.reduce((a, f) => {
      const big = x => (x.giant || x.monk ? 1 : 0), d = x => Math.hypot(x.x - aim.x, x.y - aim.y);
      return big(f) !== big(a) ? (big(f) < big(a) ? f : a) : d(f) < d(a) ? f : a;
    });
    const c = game.cannons[2], ang = Math.atan2(aim.y - c.y, aim.x - c.x), dx = Math.cos(ang), dy = Math.sin(ang);
    let best = null, bestT = Infinity;
    for (const f of pool) {
      const t = (f.x - c.x) * dx + (f.y - c.y) * dy;                 // distance along the shot's path
      if (t <= 0 || t >= bestT) continue;
      const off = Math.abs((f.x - c.x) * dy - (f.y - c.y) * dx);     // distance from the path
      if (off < f.size * (f.giant || f.monk ? 1.05 : 0.68)) { best = f; bestT = t; }
    }
    return best || near();
  }

  CW.touched = aim => aimedFish(aim, true);      // lock-on uses the same rule as a tap

  // A hit that did not catch: it already flashed when the shot landed. There is no health bar; the server decides every catch.
  function wound(f) {
    f.cwHits = (f.cwHits || 0) + 1;
  }

  const TW = window.GD_W || 1280;      // the table is as wide as the screen (mobile.js)
  let hpCanvas = null;
  function drawHealth() {
    requestAnimationFrame(drawHealth);
    const field = $('field');
    if (!field) return;
    if (!hpCanvas) {
      hpCanvas = document.createElement('canvas');
      hpCanvas.width = TW; hpCanvas.height = 720; hpCanvas.id = 'cwHealth';
      hpCanvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:3';
      field.parentElement.appendChild(hpCanvas);
    }
    const g = hpCanvas.getContext('2d');
    g.clearRect(0, 0, TW, 720);
    if (!CW.active || (window.GDFront && GDFront.active)) return;
    drawMults();
  }

  // The mummy banner across the top of the table: its three displays show the three best multipliers among the characters
  // on screen (biggest in the middle). A multiplier is what a catch really pays at the current bet (server rules.js
  // aimedCatch), divided by the bet. No prices on the characters.
  function payTimes(name) {
    const v = CW.targets[name], share = CW.shares && CW.shares[name] ? CW.shares[name][bet()] ?? 1 : 1;
    const p = Math.min(500, v * bet()) * share * (v > 10 ? CW.payScale ?? 1 : 1);
    const prize = bet() >= 1 ? Math.max(1, Math.round(p)) : Math.max(0.01, Math.round(p * 100) / 100);
    return Math.floor(prize / bet() * 10 + 1e-6) / 10;                 // one decimal, never rounded up
  }
  async function refreshPay() {
    try { const c = await api('/api/dragon/config'); if (c.shares) CW.shares = c.shares; if (c.payScale > 0) CW.payScale = c.payScale; } catch {}
  }
  // Where the three black displays sit inside assets/mult-banner.webp: left, top, width, height (%), text size.
  const DISPLAYS = [[32.7, 72.3, 35.8, 16, 6.4], [4.7, 78.6, 24, 13.5, 4.8], [72.3, 78.6, 23.5, 13, 4.8]];   // middle, left, right
  let multsKey = '';
  function drawMults() {
    const hud = $('cwHud');
    if (!hud || !CW.targets) return;
    let bar = $('cwMults');
    if (!bar) {
      const style = document.createElement('style');
      style.textContent = '#cwHud #cwMults{position:absolute;left:28%;width:44%;top:var(--it,0px);aspect-ratio:1400/470;container-type:inline-size;pointer-events:none;background:url(assets/mult-banner.webp) center/100% 100% no-repeat;filter:drop-shadow(0 .4cqw .6cqw #0009)}'
        + '#cwMults b{position:absolute;display:flex;align-items:center;justify-content:center;white-space:nowrap;font-weight:900;font-style:italic;font-family:"Arial Black",Impact,system-ui,sans-serif;line-height:1;color:#fff36a;-webkit-text-stroke:.55cqw #7a1600;paint-order:stroke fill;text-shadow:0 0 1.2cqw #ffb300,0 0 2.6cqw #ff5e00}'
        + '#cwMults b.pop{animation:cwMultPop .45s ease-out}@keyframes cwMultPop{0%{transform:scale(1.7);filter:brightness(2.2)}100%{transform:scale(1)}}'
        + '@media (prefers-reduced-motion:reduce){#cwMults b.pop{animation:none}}';
      document.head.append(style);
      bar = document.createElement('div'); bar.id = 'cwMults'; bar.setAttribute('aria-label', 'Multipliers');
      bar.append(...DISPLAYS.map(([x, y, w, h, size]) => {
        const b = document.createElement('b');
        b.style.cssText = `left:${x}%;top:${y}%;width:${w}%;height:${h}%;font-size:${size}cqw`;
        return b;
      }));
      hud.append(bar); multsKey = '';
    }
    const names = new Set();
    for (const f of game.fish) if (CW.targets[f.name] && !f.decor && !f.cwClaimed) names.add(f.name);
    const list = [...new Set([...names].map(payTimes))].sort((a, b) => b - a).slice(0, 3);   // numbers only, each once
    const key = list.join('|');
    if (key === multsKey) return;
    multsKey = key;
    [...bar.children].forEach((b, i) => {
      const text = list[i] ? '×' + list[i] : '';
      if (b.textContent === text) return;
      b.textContent = text;
      b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    });
  }

  const PAID_SHOT_MS = 500;
  let shotSeq = 0, lastPaid = 0, tapped = null;
  function sendShot(aim, cost, tf) {
    const shotId = Date.now().toString(36) + '-' + (++shotSeq).toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    const targetName = tf ? tf.name : null;
    CW.inflight++;
    CW.balance -= cost;            // shown at once; the server's balance replaces it when the result comes back
    CW.spent += cost;
    api('/api/dragon/shot', { method: 'POST', body: JSON.stringify(targetName ? { bet: cost, shotId, target: targetName } : { bet: cost, shotId }) })
      .then(r => {
        CW.inflight--;
        if (r.payScale > 0) CW.payScale = r.payScale;
        if (CW.inflight === 0) CW.balance = r.balance;
        else CW.balance = Math.min(CW.balance + (r.points || 0) + (r.jackpots || []).reduce((a, w) => a + w.amount, 0), r.balance);
        const targeted = !!targetName && r.targetId === targetName;
        if (r.points > 0) {
          const mult = r.points / r.cost;
          let f;
          if (targeted) {
            // The catch belongs to the character that was shot. If it already left the screen, another of the same
            // kind; if there is none, the win is shown on its own (never on an unrelated character).
            f = alive(tf) ? tf : game.fish.filter(x => alive(x) && x.name === targetName)
              .reduce((a, x) => !a || Math.hypot(x.x - aim.x, x.y - aim.y) < Math.hypot(a.x - aim.x, a.y - aim.y) ? x : a, null);
          } else f = pickFish(mult, aim);
          if (f) f.cwClaimed = true;
          if (f && f.god) window.GDLastGod = { god: f.god, t: performance.now() };
          // The multiplier on the result card is the real one: what the shot paid divided by the bet.
          game.award(f, 2, r.points, targeted ? Number(mult.toFixed(2)) : Math.max(1, Math.round(mult / (f ? baseMult(f) : mult))));
          // How big the show is depends on the win in bets and the size of the character, not on the dollar amount.
          const fx = game.effects.filter(e => e.kind === 'burst').pop();
          if (fx) { fx.show = mult * 10; fx.size = f ? f.size : 50; fx.color = f ? f.color : '#ffd04a'; }
          const now = performance.now();
          CW.last = now - CW.lastAt < 80 ? CW.last + r.points : r.points;
          CW.lastAt = now;
          CW.won += r.points;
        } else if (targeted && alive(tf)) wound(tf);
        if (window.CWHud) CWHud.won(r);
      })
      .catch(e => {
        CW.inflight--;
        CW.balance += cost; CW.spent -= cost;        // not charged
        if (e.code === 'INSUFFICIENT_POINTS') { refreshBalance(); openFunds(true); }
        else if (e.code === 'PLAYER_LIMIT' || e.code === 'PAYOUTS_FULL') { pendingTap = 0; held = false; if (auto) { auto = false; toggle('auto', false); } say(e.message); }
        else if (e.code !== 'RATE_LIMIT' && e.code !== 'SIGNED_OUT') say(e.message);
      });
  }

  // ---------- Hooks into the game (game.js top-level functions) ----------
  function install() {
    game.serverSeat = 2;

    const origFire = window.fire;
    window.fire = function (tap) {
      if (!CW.active) return origFire(tap);
      if (fundsOpen()) return false;
      const cost = bet();
      if (CW.balance < cost) {
        pendingTap = 0; held = false;
        if (auto) { auto = false; toggle('auto', false); }
        say('Add funds to keep playing');
        if (tap) openFunds(false);
        return false;
      }
      if (tap) tapped = { f: lock ? null : aimedFish(aim, laser), at: { x: aim.x, y: aim.y }, until: performance.now() + 900 };
      if (performance.now() - lastPaid < PAID_SHOT_MS) { if (tap) pendingTap = Math.min(pendingTap + 1, 1); return false; }   // money lasts: 2 paid shots a second
      if (CW.inflight >= 6) { if (tap) pendingTap = Math.min(pendingTap + 1, 3); return false; }
      // Before firing: the character this shot is going to. Locked: that one. Tapped: the one that was under the finger,
      // even if the shot had to wait its turn and it has swum on. Otherwise whatever is at the aim point now.
      const t = target(), locked = lock && t !== aim && canTarget(t) ? t : null;
      const kept = !locked && tapped && performance.now() < tapped.until && tapped.f && canTarget(tapped.f) ? tapped.f : null;
      const tf = locked || kept || aimedFish(aim, laser);
      // The beam ends where the finger is on the body; if the finger is just off it, on the body's middle.
      const on = tf && !locked && window.GDPixi && GDPixi.active && GDPixi.touch && GDPixi.touch(tf, aim.x, aim.y) <= 16;
      const end = !tf ? t : on ? aim : tf;
      const ok = game.fire(2, end.x, end.y, laser, laser ? tf : null) !== false;
      if (!ok) { if (tap) pendingTap = Math.min(pendingTap + 1, 3); return false; }
      lastPaid = performance.now(); tapped = null;
      sendShot({ x: end.x, y: end.y }, cost, tf);
      return true;
    };

    window.changePower = function (delta) {
      CW.betIdx = Math.max(0, Math.min(CW.ladder.length - 1, CW.betIdx + delta));
      game.cannons[2].power = Math.min(10, CW.betIdx + 1);        // cannon look grows with the bet
      say('Bet ' + money(bet()));
    };

    window.ledgerShot = function () {};                 // the server charges each shot
    window.ledgerReward = function () {};               // and pays each win (see sendShot)
    window.canShoot = function () { return CW.balance >= bet(); };

    window.moneyHud = function () { if (window.CWHud) CWHud.tick(bet()); };   // the floating HUD (cw-hud.js) shows every number

    // Practice-only parts never run on a real-money table: missions pay practice points.
    window.startMission = function () {};
    window.missionCatch = function () {};
    const main = $('game');
    if (main) main.setAttribute('aria-label', 'Golden Dragon fishing arcade');
  }
  CW.openFunds = openFunds;

  // ---------- Add Funds (CashWorld cashier) ----------
  const AMOUNTS = [10, 20, 50, 100, 200, 500];
  let fundsAmount = 0;
  function el(tag, css, text) { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  const BTN = 'margin:5px;padding:12px 16px;min-width:88px;border-radius:12px;border:2px solid #e8b44c;background:#3a1d40;color:#ffe9c4;font:800 18px system-ui;cursor:pointer';

  function buildFunds() {
    const ov = el('div', 'position:absolute;inset:0;z-index:60;display:none;place-items:center;background:#000b;font:600 15px system-ui;color:#ffe9c4');
    ov.id = 'cwFunds';
    ov.addEventListener('click', e => { if (e.target === ov) closeFunds(); });
    const box = el('div', 'position:relative;width:min(560px,92%);max-height:94%;overflow:auto;padding:16px 20px;border:2px solid #e8b44c;border-radius:18px;background:linear-gradient(#3b1c3f,#22102a);text-align:center');
    const x = el('button', 'position:absolute;right:10px;top:8px;background:none;border:0;color:#ffe9c4;font:700 26px system-ui;cursor:pointer', '×');
    x.setAttribute('aria-label', 'Close'); x.onclick = closeFunds;
    const h = el('h2', 'margin:0 0 4px;color:#ffd45d;letter-spacing:.06em', 'ADD FUNDS');
    const sub = el('p', 'margin:0 0 12px;opacity:.85'); sub.id = 'cwFundsSub';
    const body = el('div'); body.id = 'cwFundsBody';
    const status = el('p', 'min-height:20px;margin:10px 0 0;color:#ffd45d'); status.id = 'cwFundsStatus'; status.setAttribute('role', 'status');
    box.append(x, h, sub, body, status); ov.appendChild(box); $('game').appendChild(ov);   // inside the game, so it turns with it on an upright phone
  }
  function fundsStatus(t) { $('cwFundsStatus').textContent = t || ''; }
  function stepAmount() {
    fundsAmount = 0; fundsStatus('');
    $('cwFundsSub').textContent = 'How much do you want to add? Balance: ' + money(CW.balance);
    const body = $('cwFundsBody'); body.innerHTML = '';
    for (const a of AMOUNTS) { const b = el('button', BTN, '$' + a); b.onclick = () => { fundsAmount = a; stepMethod(); }; body.appendChild(b); }
  }
  async function stepMethod() {
    $('cwFundsSub').textContent = 'Add ' + money(fundsAmount) + ' with:';
    const body = $('cwFundsBody'); body.innerHTML = '';
    fundsStatus('Loading…');
    let opts = [];
    try { opts = (await api('/api/cashier/load-options?checkout=1')).options.filter(o => o.available); } catch (e) { fundsStatus(e.message); return; }
    fundsStatus(opts.length ? '' : 'No payment methods are set up yet. Please try again later.');
    for (const o of opts) {
      const b = el('button', BTN + ';display:block;width:100%;text-align:left', o.name + (o.handle && o.mode !== 'checkout' ? '  ·  ' + o.handle : ''));
      b.onclick = () => CWPay.handles(o) ? CWPay.start({ api, option: o, amount: fundsAmount, money, game: 'dragon-shooter', sub: $('cwFundsSub'), body: $('cwFundsBody'), status: fundsStatus, BTN, back: stepMethod, close: closeFunds }) : stepPaid(o);
      body.appendChild(b);
    }
    const back = el('button', BTN + ';border-color:#8a6a8e;min-width:0', 'Back'); back.onclick = stepAmount; body.appendChild(back);
  }
  function stepPaid(o) {
    $('cwFundsSub').textContent = 'Send ' + money(fundsAmount) + ' to ' + o.name + (o.handle ? ' ' + o.handle : '') + ', then tell us who it came from.';
    const body = $('cwFundsBody'); body.innerHTML = '';
    const input = el('input', 'width:80%;margin:6px auto;padding:12px;border-radius:10px;border:2px solid #e8b44c;background:#160a1b;color:#ffe9c4;font:600 16px system-ui');
    input.placeholder = 'Your ' + o.name + ' name or handle'; input.maxLength = 64;
    const paid = el('button', BTN + ';background:#e8b44c;color:#2a1530', 'I PAID');
    const back = el('button', BTN + ';border-color:#8a6a8e', 'Back'); back.onclick = stepMethod;
    paid.onclick = async () => {
      const who = input.value.trim();
      if (!who) { fundsStatus('Enter the name or handle you paid from.'); input.focus(); return; }
      paid.disabled = true; fundsStatus('Sending…');
      try {
        await api('/api/cashier/load', { method: 'POST', body: JSON.stringify({ amount: fundsAmount, method: o.key, senderHandle: who, game: 'dragon-shooter' }) });
        $('cwFundsBody').innerHTML = '';
        $('cwFundsSub').textContent = 'Request sent. Your ' + money(fundsAmount) + ' is added as soon as it is approved.';
        fundsStatus('');
        const ok = el('button', BTN, 'OK'); ok.onclick = closeFunds; $('cwFundsBody').appendChild(ok);
      } catch (e) { paid.disabled = false; fundsStatus(e.message); }
    };
    body.append(input, el('br'), paid, back);
    input.focus();
  }
  function openFunds(outOfMoney) {
    if (!$('cwFunds')) return;
    held = false; pendingTap = 0;
    stepAmount();
    if (outOfMoney) $('cwFundsSub').textContent = 'You are out of funds. Add more to keep playing.';
    $('cwFunds').style.display = 'grid';
  }
  function closeFunds() { $('cwFunds').style.display = 'none'; }
  function fundsOpen() { const f = $('cwFunds'); return !!f && f.style.display !== 'none'; }

  // ---------- Start ----------
  async function boot() {
    if (!window.GDShell || typeof game === 'undefined') { blocker('Something went wrong', 'The game did not load. Open it again from the arcade.'); return; }
    try {
      const [me, cfg] = await Promise.all([api('/api/cashier/me'), api('/api/dragon/config').catch(() => null)]);
      CW.balance = Number(me.balance) || 0;
      CW.username = me.username || 'Player';
      if (cfg && Array.isArray(cfg.betLadder) && cfg.betLadder.length) CW.ladder = cfg.betLadder;
      if (cfg && cfg.targetCatch && cfg.targets && typeof cfg.targets === 'object') CW.targets = cfg.targets;   // server decides catches per character
    } catch (e) {
      if (e.code !== 'SIGNED_OUT') blocker('Can’t reach CashWorld', 'We could not load your balance. Check your connection and open the game again from the arcade.');
      return;
    }
    install();
    buildFunds();
    drawHealth();
    CW.active = true;
    window.GDCashBalance = () => CW.balance;
    game.cannons[2].power = 1;
    GDShell.setPlayer(CW.username);
    // Open the game lobby first; the player picks a game. (Tables are entered from the lobby tiles.)
    if (window.CWHud) CWHud.start(CW);
    let again = null; try { again = sessionStorage.getItem('gdEnter'); sessionStorage.removeItem('gdEnter'); } catch {}
    if (again !== null && [0, 1, 2].includes(Number(again))) GDShell.enter(Number(again));   // the phone was turned mid-game (mobile.js)
    else GDShell.lobby();

    refreshPay(); setInterval(refreshPay, 30000);
    setInterval(refreshBalance, 15000);   // fallback; the live stream below updates the balance at once
    window.CWLive && CWLive.open(API, token, b => { if (CW.inflight === 0) CW.balance = b; });
  }
  // Not 'load': that waits for every piece of game art. The lobby opens first; the art keeps loading behind it.
  if (document.readyState === 'complete') boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
