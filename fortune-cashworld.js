'use strict';
// ============================================================
//  Golden Dragon Fortune in CashWorld mode (real money on the CashWorld balance).
//  Turned on when the page has a CashWorld session: ?token= from the arcade, or the token the fish table keeps
//  (sessionStorage 'cwToken'). Opened without one, the page stays in practice mode (free spins).
//  - Each spin goes to POST /api/dragon/fortune/spin. The server charges the bet, rolls the 243-ways board and pays
//    the win with the owner's payout mode, pace limits and caps (the same ones as Golden Dragon fish and slots).
//  - The reels show only the board the server returns. The browser never decides a win.
//  - Balance is the player's CashWorld balance. Add Funds uses the CashWorld cashier.
//  Cashier code matches slots-cashworld.js; keep the two in step.
// ============================================================
(function () {
  const qs = new URLSearchParams(location.search);
  let token = qs.get('token');
  const API = (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && qs.get('api') || 'https://cashworld-backend-production.up.railway.app').replace(/\/$/, '');   // ?api= only on a developer's own machine: a link must never choose where a player's sign-in is sent
  const ARCADE = 'https://www.cashworldarcade.com';
  try {
    if (token) { sessionStorage.setItem('cwToken', token); history.replaceState(null, '', location.pathname); }
    else token = sessionStorage.getItem('cwToken');
  } catch {}

  const CWF = window.GDFortuneCW = {
    mode: token ? 'cashworld' : 'practice', ready: false, busy: false,
    balance: 0, username: '', ladder: [1, 2, 3, 5, 10, 15, 20, 30, 50, 100], betIdx: 0,
    request: null,
  };
  if (!token) return;

  const $ = id => document.getElementById(id);
  const money = n => { const v = Math.round((n || 0) * 100) / 100, c = v % 1 ? 2 : 0; return '$' + v.toLocaleString('en-US', { minimumFractionDigits: c, maximumFractionDigits: c }); };
  const bet = () => CWF.ladder[Math.min(CWF.betIdx, CWF.ladder.length - 1)];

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
    box.style.cssText = 'max-width:420px;padding:28px;border:2px solid #d7a24a;border-radius:16px;background:#2a0c0c';
    const h = document.createElement('h2'); h.textContent = title; h.style.cssText = 'margin:0 0 10px;color:#ffd98a';
    const p = document.createElement('p'); p.textContent = text;
    const a = document.createElement('a'); a.href = ARCADE; a.textContent = 'Back to CashWorld Arcade';
    a.style.cssText = 'display:inline-block;margin-top:14px;padding:10px 18px;border-radius:10px;background:#d7a24a;color:#2a0c0c;text-decoration:none;font-weight:800';
    box.append(h, p, a); el.appendChild(box);
  }
  function expired() {
    CWF.ready = false;
    try { sessionStorage.removeItem('cwToken'); } catch {}
    if (window.CWAuth) CWAuth.showLogin('Your session ended. Please sign in again.');
    else blocker('Please sign in again', 'Your CashWorld session ended.');
  }

  // ---------- Page state ----------
  function updateBet() { $('betAmt').textContent = money(bet()); }
  function setBalance(v) { CWF.balance = Number(v) || 0; $('total').textContent = money(CWF.balance); }
  function activate() {
    $('cwBar').hidden = false;
    const tag = document.querySelector('header .tag'); if (tag) tag.textContent = 'CASHWORLD ARCADE';
    const lbl = $('total').parentElement.querySelector('small'); if (lbl) lbl.textContent = 'BALANCE';
    const intro = $('result'); if (intro) intro.textContent = 'Press spin. Spins are paid from your CashWorld balance.';
    const note = document.querySelector('p.note'); if (note) note.textContent = 'Spins use your CashWorld balance. Wins are paid to it as they land.';
    setBalance(CWF.balance);
    updateBet();
  }
  async function refresh() {
    if (CWF.busy || !CWF.ready) return;
    try { setBalance((await api('/api/cashier/me')).balance); } catch {}
  }

  // ---------- Spin ----------
  // Called by the page. Charges the bet and returns the server's result (board, cells, win), or null.
  async function request() {
    if (CWF.busy) return null;
    if (!CWF.ready) { $('result').textContent = 'Loading your balance…'; return null; }
    const cost = bet();
    if (CWF.balance < cost) { $('result').textContent = 'Add funds to keep spinning.'; openFunds(true); return null; }
    CWF.busy = true;
    const spinId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    try {
      const r = await api('/api/dragon/fortune/spin', { method: 'POST', body: JSON.stringify({ bet: cost, spinId }) });
      setBalance(CWF.balance - cost);      // the win shows when the reels stop: the page calls settle()
      return r;
    } catch (e) {
      CWF.busy = false;
      if (e.code === 'INSUFFICIENT_POINTS') { refresh(); openFunds(true); }
      else if (e.code !== 'SIGNED_OUT') $('result').textContent = e.message;
      return null;
    }
  }
  CWF.request = request;
  CWF.settle = r => { CWF.busy = false; setBalance(r.balance); if (window.CWLive) CWLive.celebrate(r.jackpots); };
  CWF.busyNow = () => CWF.busy;

  // ---------- Add Funds (CashWorld cashier) ----------
  // The pop-up itself is cw-pay.js, shared with every game and matched to Load on the CashWorld home page.
  let fundsReady = false;
  function openFunds(outOfMoney) {
    if (!fundsReady) return;
    CWPay.open({ api, balance: CWF.balance, game: 'golden-dynasty', out: !!outOfMoney, onBalance: n => { if (!CWF.busy) { setBalance(n); } } });
  }
  CWF.openFunds = openFunds;

  // ---------- Start ----------
  async function boot() {
    try {
      const [me, cfg] = await Promise.all([api('/api/cashier/me'), api('/api/dragon/fortune/config').catch(() => null)]);
      CWF.username = me.username || 'Player';
      setBalance(me.balance);
      if (cfg && Array.isArray(cfg.betLadder) && cfg.betLadder.length) CWF.ladder = cfg.betLadder;
    } catch (e) {
      if (e.code !== 'SIGNED_OUT') blocker('Can’t reach CashWorld', 'We could not load your balance. Check your connection and open the page again from the arcade.');
      return;
    }
    CWF.ready = true;
    if (window.CWLive) {
      const strip = document.createElement('div'); strip.className = 'cwstrip'; document.querySelector('header').after(strip); CWLive.potsBar(strip);
      api('/api/arcade/live').then(l => CWLive.setPots(l.pots)).catch(() => {});
    }
    fundsReady = true;
    activate();
    setInterval(refresh, 15000);   // fallback; the live stream updates the balance at once
    window.CWLive && CWLive.open(API, token, b => { if (!CWF.busy) setBalance(b); });
  }

  $('betUp').onclick = () => { if (!CWF.busy) { CWF.betIdx = Math.min(CWF.ladder.length - 1, CWF.betIdx + 1); updateBet(); } };
  $('betDown').onclick = () => { if (!CWF.busy) { CWF.betIdx = Math.max(0, CWF.betIdx - 1); updateBet(); } };
  $('addFunds').onclick = () => { if (!CWF.busy) openFunds(false); };
  window.addEventListener('load', boot);
})();
