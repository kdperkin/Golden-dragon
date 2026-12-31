'use strict';
// ============================================================
//  Golden Dragon slots in CashWorld mode (real money on the CashWorld balance).
//  Turned on when the page has a CashWorld session: ?token= from the arcade, or the token the fish table keeps
//  (sessionStorage 'cwToken'). Opened without one, the page stays in practice mode (slots.html's free spins).
//  - Each spin goes to POST /api/dragon/slots/spin. The server charges the bet, rolls the board and pays the win
//    with the owner's payout mode, pace limits and caps (the same ones as Golden Dragon fish and Galaxy Raid).
//  - The reels show only the board the server returns. The browser never decides a win.
//  - Balance is the player's CashWorld balance. Add Funds uses the CashWorld cashier.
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

  const CWS = window.GDSlotsCW = {
    mode: token ? 'cashworld' : 'practice', ready: false, busy: false,
    balance: 0, username: '', ladder: [1, 2, 3, 5, 10, 15, 20, 30, 50, 100], betIdx: 0,
    spin: null,
  };
  if (!token) return;

  const $ = id => document.getElementById(id);
  const money = n => { const v = Math.round((n || 0) * 100) / 100, c = v % 1 ? 2 : 0; return '$' + v.toLocaleString('en-US', { minimumFractionDigits: c, maximumFractionDigits: c }); };
  const bet = () => CWS.ladder[Math.min(CWS.betIdx, CWS.ladder.length - 1)];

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

  // ---------- Banner shown when the session is missing or expired ----------
  function blocker(title, text) {
    let el = $('cwBlock');
    if (!el) {
      el = document.createElement('div');
      el.id = 'cwBlock';
      el.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-items:center;background:#000c;font:600 16px system-ui;color:#ffe9c4;text-align:center;padding:16px';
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
    CWS.ready = false;
    try { sessionStorage.removeItem('cwToken'); } catch {}
    if (window.CWAuth) CWAuth.showLogin('Your session ended. Please sign in again.');
    else blocker('Please sign in again', 'Your CashWorld session ended.');
  }

  // ---------- Page state ----------
  function setBusy(on) {
    CWS.busy = on;
    $('spin').disabled = on;
    $('betUp').disabled = on; $('betDown').disabled = on;
    [...$('themes').children].forEach(b => b.disabled = on);
  }
  function updateBet() { $('betAmt').textContent = money(bet()); }
  function activate() {
    $('cwBar').hidden = false;
    const tag = document.querySelector('header .tag'); if (tag) tag.textContent = 'CASHWORLD ARCADE';
    $('spin').textContent = 'SPIN';
    $('total').parentElement.querySelector('small').textContent = 'BALANCE';
    $('last').parentElement.querySelector('small').textContent = 'LAST WIN';
    $('total').textContent = money(CWS.balance);
    $('last').textContent = '$0';
    const intro = document.querySelector('main > p');
    if (intro) intro.textContent = 'Match 3, 4 or 5 from the left on any row to win 10, 25 or 60 times your bet. Spins are paid from your CashWorld balance.';
    const th = document.querySelector('#guide th:last-child'); if (th) th.textContent = 'Pays x your bet';
    const gp = document.querySelector('#guide > p');
    if (gp) gp.textContent = 'Each of the three rows counts on its own. Wins go to your CashWorld balance.';
    updateBet();
  }

  async function refresh() {
    if (CWS.busy || !CWS.ready) return;
    try {
      const me = await api('/api/cashier/me');
      CWS.balance = Number(me.balance) || 0;
      $('total').textContent = money(CWS.balance);
    } catch {}
  }

  // ---------- Spin ----------
  // `current` is the board on screen; returns the board the server sent (or null if nothing was spun).
  async function spin(current) {
    if (CWS.busy) return null;
    if (!CWS.ready) { $('result').textContent = 'Loading your balance…'; return null; }
    const cost = bet();
    if (CWS.balance < cost) { $('result').textContent = 'Add funds to keep spinning.'; openFunds(true); return null; }
    setBusy(true);
    $('result').textContent = 'Reels spinning…';
    $('last').textContent = '$0';
    const spinId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    let r;
    try {
      r = await api('/api/dragon/slots/spin', { method: 'POST', body: JSON.stringify({ bet: cost, spinId }) });
    } catch (e) {
      setBusy(false);
      if (e.code === 'INSUFFICIENT_POINTS') { refresh(); openFunds(true); }
      else if (e.code !== 'SIGNED_OUT') $('result').textContent = e.message;
      return null;
    }
    $('total').textContent = money(CWS.balance - cost);          // the win shows when the reels stop
    await window.GDSlotsView.spin(current, r.board);
    CWS.balance = r.balance;
    $('total').textContent = money(CWS.balance);
    if (window.CWLive) CWLive.celebrate(r.jackpots);
    window.GDSlotsView.win({ points: r.win > 0 ? r.multiple : 0, matches: r.matches, label: r.win ? '+' + money(r.win) : '' });
    $('last').textContent = money(r.win);
    if (r.win && r.limitClamped) $('result').textContent = 'Daily win limit reached. Paid ' + money(r.win) + ' this spin.';
    else if (r.win) $('result').textContent = 'Match! +' + money(r.win);
    else $('result').textContent = 'No matching row this spin.';
    if (r.playerWonToday >= r.playerDailyCap) $('result').textContent += ' Daily win limit reached; it resets at midnight Eastern.';
    setBusy(false);
    return r.board;
  }
  CWS.spin = spin;

  // ---------- Add Funds (CashWorld cashier) ----------
  const AMOUNTS = [10, 20, 50, 100, 200, 500];
  let fundsAmount = 0;
  function el(tag, css, text) { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  const BTN = 'margin:5px;padding:12px 16px;min-width:88px;border-radius:12px;border:2px solid #e8b44c;background:#3a1d40;color:#ffe9c4;font:800 18px system-ui;cursor:pointer';

  function buildFunds() {
    const ov = el('div', 'position:fixed;inset:0;z-index:60;display:none;place-items:center;background:#000b;font:600 15px system-ui;color:#ffe9c4;padding:12px');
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
    $('cwFundsSub').textContent = 'How much do you want to add? Balance: ' + money(CWS.balance);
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
      b.onclick = () => CWPay.handles(o) ? CWPay.start({ api, option: o, amount: fundsAmount, money, game: 'golden-slots', sub: $('cwFundsSub'), body: $('cwFundsBody'), status: fundsStatus, BTN, back: stepMethod, close: closeFunds }) : stepPaid(o);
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
        await api('/api/cashier/load', { method: 'POST', body: JSON.stringify({ amount: fundsAmount, method: o.key, senderHandle: who, game: 'golden-slots' }) });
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
    stepAmount();
    if (outOfMoney) $('cwFundsSub').textContent = 'You are out of funds. Add more to keep playing.';
    $('cwFunds').style.display = 'grid';
  }
  function closeFunds() { if ($('cwFunds')) $('cwFunds').style.display = 'none'; }

  // ---------- Start ----------
  async function boot() {
    if (!window.GDSlotsView) { blocker('Something went wrong', 'The slots did not load. Open them again from the arcade.'); return; }
    try {
      const [me, cfg] = await Promise.all([api('/api/cashier/me'), api('/api/dragon/slots/config').catch(() => null)]);
      CWS.balance = Number(me.balance) || 0;
      CWS.username = me.username || 'Player';
      if (cfg && Array.isArray(cfg.betLadder) && cfg.betLadder.length) CWS.ladder = cfg.betLadder;
    } catch (e) {
      if (e.code !== 'SIGNED_OUT') blocker('Can’t reach CashWorld', 'We could not load your balance. Check your connection and open the slots again from the arcade.');
      return;
    }
    CWS.ready = true;
    if (window.CWLive) {
      const strip = document.createElement('div'); strip.className = 'cwstrip'; document.querySelector('header').after(strip); CWLive.potsBar(strip);
      api('/api/arcade/live').then(l => CWLive.setPots(l.pots)).catch(() => {});
    }
    buildFunds();
    activate();
    setInterval(refresh, 15000);   // fallback; the live stream updates the balance at once
    window.CWLive && CWLive.open(API, token, b => { if (!CWS.busy) { CWS.balance = b; $('total').textContent = money(b); } });
  }

  $('betUp').onclick = () => { if (!CWS.busy) { CWS.betIdx = Math.min(CWS.ladder.length - 1, CWS.betIdx + 1); updateBet(); } };
  $('betDown').onclick = () => { if (!CWS.busy) { CWS.betIdx = Math.max(0, CWS.betIdx - 1); updateBet(); } };
  $('addFunds').onclick = () => { if (!CWS.busy) openFunds(false); };
  window.addEventListener('load', boot);
})();
