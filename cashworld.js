'use strict';
// ============================================================
//  Golden Dragon — CashWorld mode (real-money play on the CashWorld arcade backend).
//  Turned on when the arcade opens the game with the player's session (?token=…, from /play-dragon).
//  - Balance is the player's CashWorld balance (same wallet as Galaxy Raid), refreshed every few seconds.
//  - Every shot goes to POST /api/dragon/shot: the server charges the bet and decides the win with the owner's
//    payout mode, pace limits and caps (same engine as Galaxy Raid). The game only shows the catch that was paid.
//  - Bets: whole dollars on the server's ladder ($1 to $100). 1 point = $1.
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

  // Game tiles open each game at its Vercel address. The CashWorld session travels with the link (?token=),
  // because a different domain does not share this browser's session storage. Local test hosts stay relative.
  const VERCEL = 'https://golden-dragon-fortune.vercel.app/';
  window.cwOpenGame = function (page) {
    const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    const t = sessionStorage.getItem('cwToken');
    location.href = (local ? '' : VERCEL) + page + (t && !local ? '?token=' + encodeURIComponent(t) : '');
  };
  const CW = window.CW = {
    pending: !!token, active: false, API,
    balance: 0, won: 0, spent: 0, last: 0, lastAt: -1e9,
    ladder: [1, 2, 3, 5, 10, 15, 20, 30, 50, 100], betIdx: 0,
    inflight: 0, username: '', zeroPrompted: false,
  };
  if (!token) {
    // Standalone sign-in: CashWorld mobile ID + password (same accounts as the arcade).
    const f = document.getElementById('cwLoginForm');
    const user = document.getElementById('cwUser'), pass = document.getElementById('cwPass');
    const rem = document.getElementById('cwRemember'), st = document.getElementById('cwStatus');
    const btn = document.getElementById('cwSubmit');
    try { const saved = localStorage.getItem('cwRememberedUser'); if (saved && user) { user.value = saved; rem.checked = true; } } catch {}
    if (f) f.onsubmit = async e => {
      e.preventDefault();
      const name = user.value.trim(), password = pass.value;
      if (!name || !password) { st.textContent = 'Enter your mobile ID and password.'; return; }
      btn.disabled = true; st.textContent = 'Signing in…';
      try {
        const r = await fetch(API + '/api/auth/login', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: name, password }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.accessToken) { st.textContent = d.error || d.message || 'Sign-in failed. Check your ID and password.'; return; }
        try {
          sessionStorage.setItem('cwToken', d.accessToken);
          if (rem.checked) localStorage.setItem('cwRememberedUser', name); else localStorage.removeItem('cwRememberedUser');
        } catch {}
        pass.value = '';
        location.reload();
      } catch { st.textContent = 'Can’t reach CashWorld. Try again.'; }
      finally { btn.disabled = false; }
    };
    return;
  }

  const $ = id => document.getElementById(id);
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  const bet = () => CW.ladder[Math.min(CW.betIdx, CW.ladder.length - 1)];

  async function api(path, opts = {}) {
    const r = await fetch(API + path, {
      ...opts,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, ...(opts.headers || {}) },
    });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401) { expired(); throw Object.assign(new Error('Signed out'), { code: 'SIGNED_OUT' }); }
    if (!r.ok) throw Object.assign(new Error(data.message || 'Something went wrong. Try again.'), { code: data.error, status: r.status });
    return data;
  }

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
    blocker('Please sign in again', 'Your CashWorld session ended. Open Golden Dragon again from the arcade.');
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

  let shotSeq = 0;
  function sendShot(aim, cost) {
    const shotId = Date.now().toString(36) + '-' + (++shotSeq).toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    CW.inflight++;
    CW.balance -= cost;            // shown at once; the server's balance replaces it when the result comes back
    CW.spent += cost;
    api('/api/dragon/shot', { method: 'POST', body: JSON.stringify({ bet: cost, shotId }) })
      .then(r => {
        CW.inflight--;
        if (CW.inflight === 0) CW.balance = r.balance;
        else CW.balance = Math.min(CW.balance + (r.points || 0), r.balance);
        if (r.points > 0) {
          const mult = r.points / r.cost;
          const f = pickFish(mult, aim);
          if (f) f.cwClaimed = true;
          game.award(f, 2, r.points, Math.max(1, Math.round(mult / (f ? baseMult(f) : mult))));
          const now = performance.now();
          CW.last = now - CW.lastAt < 80 ? CW.last + r.points : r.points;
          CW.lastAt = now;
          CW.won += r.points;
        }
      })
      .catch(e => {
        CW.inflight--;
        CW.balance += cost; CW.spent -= cost;        // not charged
        if (e.code === 'INSUFFICIENT_POINTS') { refreshBalance(); openFunds(true); }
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
      if (CW.inflight >= 6) { if (tap) pendingTap = Math.min(pendingTap + 1, 3); return false; }
      const t = target();
      const ok = game.fire(2, t.x, t.y, laser) !== false;
      if (!ok) { if (tap) pendingTap = Math.min(pendingTap + 1, 3); return false; }
      sendShot({ x: t.x, y: t.y }, cost);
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

    const origHud = window.moneyHud;
    window.moneyHud = function () {
      origHud();
      setText('hudBalance', money(CW.balance));
      setText('hudCost', money(bet()));
      setText('hudLast', money(CW.last));
      setText('hudWon', money(CW.won));
      setText('hudSpent', money(CW.spent));
      setText('level', money(bet()));
      // Jackpot plaques: big characters pay 100x the bet and up (server boss prizes), shown at the current bet.
      for (const id of ['minor', 'major', 'grand', 'mini']) setText(id, money(bet() * 100) + '+');
    };

    // The player's own "+" button opens the CashWorld Add Funds panel instead of demo points.
    const add = $('addFunds');
    if (add) { add.title = 'Add funds'; add.setAttribute('aria-label', 'Add funds'); add.onclick = () => openFunds(false); }

    // Exit from a table returns to the Golden Dragon lobby (shell default); logout ends the CashWorld session.
    const exit = $('lobbyExit');
    if (exit) { exit.title = 'Back to lobby'; exit.setAttribute('aria-label', 'Back to lobby'); }
    const lo = $('logoutProfile');
    if (lo) lo.onclick = () => { try { sessionStorage.removeItem('cwToken'); } catch {} location.reload(); };

    // Practice-only parts that would mislead in real-money play: missions (their rewards aren't paid by the
    // server), practice-point jackpot plaques and the computer players' seats.
    window.startMission = function () {};
    window.missionCatch = function () {};
    const ms = $('mission'); if (ms) ms.hidden = true;
    for (const id of ['minor', 'major', 'grand', 'mini']) { const b = $(id); if (b) b.dataset.cw = '1'; }
    const labels = { hudBalance: 'BALANCE', hudSpent: 'TOTAL BET', hudCost: 'BET PER SHOT', hudLast: 'LAST WIN', hudWon: 'TOTAL WON' };
    for (const [id, text] of Object.entries(labels)) { const sp = $(id)?.parentElement?.querySelector('span'); if (sp) sp.textContent = text; }

    const st = document.createElement('style'); st.textContent = '#level::before{content:none}'; document.head.appendChild(st);

    // Golden Slots in CashWorld mode: the same session carries over (sessionStorage) to slots.html.
    const icons = document.querySelector('.side-left .icons');
    if (icons) {
      const sb = document.createElement('button');
      sb.className = 'ico-btn'; sb.textContent = '🎰'; sb.title = 'Golden Slots';
      sb.setAttribute('aria-label', 'Golden Slots');
      sb.onclick = () => { location.href = 'slots.html'; };
      icons.append(sb);
    }   // bet shows "$3", not "x3"

    const title = document.querySelector('.hud-title span');
    if (title) title.textContent = 'CASHWORLD ARCADE';
    const main = $('game');
    if (main) main.setAttribute('aria-label', 'Golden Dragon fishing arcade');
  }

  // ---------- Add Funds (CashWorld cashier) ----------
  const AMOUNTS = [10, 20, 50, 100, 200, 500];
  let fundsAmount = 0;
  function el(tag, css, text) { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  const BTN = 'margin:5px;padding:12px 16px;min-width:88px;border-radius:12px;border:2px solid #e8b44c;background:#3a1d40;color:#ffe9c4;font:800 18px system-ui;cursor:pointer';

  function buildFunds() {
    const ov = el('div', 'position:fixed;inset:0;z-index:60;display:none;place-items:center;background:#000b;font:600 15px system-ui;color:#ffe9c4');
    ov.id = 'cwFunds';
    ov.addEventListener('click', e => { if (e.target === ov) closeFunds(); });
    const box = el('div', 'position:relative;width:min(560px,92vw);padding:22px 20px;border:2px solid #e8b44c;border-radius:18px;background:linear-gradient(#3b1c3f,#22102a);text-align:center');
    const x = el('button', 'position:absolute;right:10px;top:8px;background:none;border:0;color:#ffe9c4;font:700 26px system-ui;cursor:pointer', '×');
    x.setAttribute('aria-label', 'Close'); x.onclick = closeFunds;
    const h = el('h2', 'margin:0 0 4px;color:#ffd45d;letter-spacing:.06em', 'ADD FUNDS');
    const sub = el('p', 'margin:0 0 12px;opacity:.85'); sub.id = 'cwFundsSub';
    const body = el('div'); body.id = 'cwFundsBody';
    const status = el('p', 'min-height:20px;margin:10px 0 0;color:#ffd45d'); status.id = 'cwFundsStatus'; status.setAttribute('role', 'status');
    box.append(x, h, sub, body, status); ov.appendChild(box); document.body.appendChild(ov);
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
    try { opts = (await api('/api/cashier/load-options')).options.filter(o => o.available); } catch (e) { fundsStatus(e.message); return; }
    fundsStatus(opts.length ? '' : 'No payment methods are set up yet. Please try again later.');
    for (const o of opts) {
      const b = el('button', BTN + ';display:block;width:100%;text-align:left', o.name + (o.handle ? '  ·  ' + o.handle : ''));
      b.onclick = () => stepPaid(o);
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
        await api('/api/cashier/load', { method: 'POST', body: JSON.stringify({ amount: fundsAmount, method: o.key, senderHandle: who }) });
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
    GDShell.loading('Signing in…');
    try {
      const [me, cfg] = await Promise.all([api('/api/cashier/me'), api('/api/dragon/config').catch(() => null)]);
      CW.balance = Number(me.balance) || 0;
      CW.username = me.username || 'Player';
      if (cfg && Array.isArray(cfg.betLadder) && cfg.betLadder.length) CW.ladder = cfg.betLadder;
    } catch (e) {
      if (e.code !== 'SIGNED_OUT') blocker('Can’t reach CashWorld', 'We could not load your balance. Check your connection and open the game again from the arcade.');
      return;
    }
    install();
    buildFunds();
    CW.active = true;
    window.GDCashBalance = () => CW.balance;
    game.cannons[2].power = 1;
    GDShell.setPlayer(CW.username);
    GDShell.lobby();
    const showBal = () => { const pm = $('profileMode'); if (pm) pm.textContent = 'CASHWORLD · ' + money(CW.balance); };
    showBal();
    setInterval(() => { refreshBalance(); showBal(); }, 5000);
  }
  window.addEventListener('load', boot);
})();
