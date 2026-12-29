// ============================================================
//  CashWorld sign-in for Golden Dragon. Players use their CashWorld Arcade username and password
//  (POST /api/auth/login on the arcade backend): same accounts, same balances. There is no practice or cloud login.
//  - window.CWAuth.refresh(): new access token from the saved refresh token (the games call it when a token runs out).
//  - window.CWAuth.showLogin(message): the sign-in page. Portrait and landscape, on the owner's artwork.
// ============================================================
(function () {
  var API = 'https://cashworld-backend-production.up.railway.app';
  var ARCADE = 'https://www.cashworldarcade.com';
  var pend = null;
  function get(st, k) { try { return st.getItem(k); } catch (e) { return null; } }
  function set(st, k, v) { try { if (v == null) st.removeItem(k); else st.setItem(k, v); } catch (e) {} }
  function post(path, body) {
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  }
  function clear() {
    set(sessionStorage, 'cwToken', null); set(sessionStorage, 'cwRefresh', null); set(localStorage, 'cwRefresh', null);
  }
  // Resolves to a new access token, or null when the player has to sign in again.
  function refresh() {
    if (pend) return pend;
    var mine = get(sessionStorage, 'cwRefresh'), store = mine ? sessionStorage : localStorage;
    var rt = mine || get(localStorage, 'cwRefresh');
    if (!rt) return Promise.resolve(null);
    pend = post('/api/auth/refresh', { refreshToken: rt }).then(function (r) {
      if (!r.ok) { if (r.status === 401) set(store, 'cwRefresh', null); return null; }
      return r.json().then(function (j) {
        set(store, 'cwRefresh', j.refreshToken); set(sessionStorage, 'cwToken', j.accessToken);
        return j.accessToken;
      });
    }).catch(function () { return null; }).then(function (t) { pend = null; return t; });
    return pend;
  }

  var CSS = '#cwGate{position:fixed;inset:0;z-index:9999;overflow:auto;background:#1a0530;font:600 16px system-ui,sans-serif;color:#fff;-webkit-text-size-adjust:100%}' +
    '#cwGate *{box-sizing:border-box}' +
    '#cwGate .back{position:fixed;inset:-30px;background:url(assets/login-art.jpg) center 12%/cover;filter:blur(18px) brightness(.55)}' +
    // Portrait: the artwork at its own shape (1024x1536), as large as the screen allows.
    '#cwGate .stage{position:relative;margin:0 auto;min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%}' +
    '#cwGate .art,#cwGate .card{position:relative;flex:none;width:var(--w);background:url(assets/login-art.jpg) no-repeat;background-size:var(--w) auto}' +
    '#cwGate{--w:min(100vw,max(300px,66.66dvh))}' +
    '#cwGate .art{height:calc(var(--w)*.5713)}' +
    '#cwGate .card{height:calc(var(--w)*.9287);background-position:0 calc(var(--w)*-.5713);container-type:inline-size}' +
    '#cwGate .card>*{position:absolute;margin:0}' +
    '#cwGate input.f{left:25.2%;height:8.4%;background:transparent;border:0;outline:0;color:#fff;font:500 max(16px,4cqw) system-ui,sans-serif;padding:0;border-radius:6px}' +
    '#cwGate input.f::placeholder{color:#cfcbd8;opacity:1}' +
    '#cwGate input.f:-webkit-autofill{-webkit-text-fill-color:#fff;transition:background-color 99999s}' +
    '#cwGate .card:has(#cwUser:focus)::before,#cwGate .card:has(#cwPass:focus)::before{content:"";position:absolute;left:12.7%;width:74.7%;height:10%;border-radius:2.4cqw;box-shadow:0 0 0 2px #ffd76a,0 0 16px #ffd76a99;top:19.1%;pointer-events:none}' +
    '#cwGate .card:has(#cwPass:focus)::before{top:31.6%}' +
    '#cwGate button,#cwGate a.h{background:transparent;border:0;box-shadow:none;text-shadow:none;animation:none;min-width:0;min-height:0;padding:0;cursor:pointer;color:transparent;font-size:1px;border-radius:10px;-webkit-tap-highlight-color:transparent}' +
    '#cwGate button:focus-visible,#cwGate a.h:focus-visible{outline:3px solid #ffd76a}' +
    '#cwGate #cwGo{border-radius:99px}#cwGate #cwGo:active{background:#0002}#cwGate #cwGo:disabled{background:#0006;cursor:wait}' +
    '#cwGate #cwRem{appearance:none;-webkit-appearance:none;background:transparent;border:0;cursor:pointer;display:grid;place-items:center}' +
    '#cwGate #cwRem:checked::after{content:"\\2713";color:#ffd76a;font:900 5cqw/1 system-ui}' +
    '#cwGate #cwMsg{left:50%;transform:translateX(-50%);width:max-content;max-width:88%;bottom:81.6%;z-index:3;padding:.35em 1em;border-radius:1em;text-align:center;font:700 max(13px,3cqw)/1.25 system-ui;color:#fff;background:#a3121f;border:1px solid #ffd76a;box-shadow:0 2px 10px #000a}' +
    '#cwGate #cwMsg:empty{display:none}' +
    '#cwGate #cwMsg.ok{background:#1d2f73}' +
    // Landscape: the same artwork split in two, picture on the left and sign-in panel on the right.
    '@media (orientation:portrait){#cwGate{background:linear-gradient(#1a0530,#1d0327 70%,#1c0326)}#cwGate .back{display:none}#cwGate .stage{justify-content:flex-start}}' +
    '@media (orientation:landscape){#cwGate .stage{flex-direction:row;gap:0}' +
    '#cwGate .art{width:min(calc(100vw - min(48vw,112dvh)),110dvh);height:auto;aspect-ratio:1024/600;background-size:100% auto;margin-right:-1vw;' +
    '-webkit-mask-image:linear-gradient(#000 82%,#0000),linear-gradient(90deg,#0000,#000 6% 94%,#0000);-webkit-mask-composite:source-in;mask-image:linear-gradient(#000 82%,#0000),linear-gradient(90deg,#0000,#000 6% 94%,#0000);mask-composite:intersect}' +
    '#cwGate{--w:min(48vw,112dvh)}' +
    '#cwGate .card{clip-path:polygon(1% 11%,5% 8.5%,17% 7%,19% 4%,30% 1%,50% 0,70% 1%,82% 5%,83% 8%,95% 8.5%,99% 12%,98.6% 80%,94% 83%,69% 86%,50% 91%,32% 86%,7% 84%,2% 79%)}}';

  function showLogin(message) {
    if (document.getElementById('cwGate')) return;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var ov = document.createElement('div'); ov.id = 'cwGate';
    // Positions are the painted controls' own places on the artwork (percent of the panel).
    ov.innerHTML = '<div class="back"></div><div class="stage"><div class="art" role="img" aria-label="Golden Dragon">' +
      '<a class="h" href="' + ARCADE + '" aria-label="Back to CashWorld Arcade" style="position:absolute;left:0;top:7%;width:12%;height:16%"></a></div>' +
      '<form class="card" novalidate><div id="cwMsg" role="alert"></div>' +
      '<input class="f" id="cwUser" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Username" aria-label="CashWorld username" style="top:20%;width:60%">' +
      '<input class="f" id="cwPass" name="password" type="password" autocomplete="current-password" placeholder="Password" aria-label="CashWorld password" style="top:32.4%;width:52%">' +
      '<button type="button" id="cwEye" aria-label="Show password" aria-pressed="false" style="left:78%;top:32%;width:9%;height:9%">Show</button>' +
      '<input type="checkbox" id="cwRem" aria-label="Remember me" style="left:14%;top:44.6%;width:5.4%;height:5.8%">' +
      '<label for="cwRem" style="left:20%;top:44%;width:22%;height:7%;cursor:pointer"></label>' +
      '<button type="button" id="cwForgot" aria-label="Forgot password" style="left:62%;top:44%;width:26%;height:7%">Forgot password</button>' +
      '<button type="submit" id="cwGo" aria-label="Sign in" style="left:15.7%;top:54%;width:68.8%;height:12.8%">Sign in</button>' +
      '<a class="h" href="' + ARCADE + '/?signup=1" aria-label="Create account" style="left:54%;top:68.6%;width:28%;height:7.4%"></a>' +
      '</form></div>';
    document.body.appendChild(ov);
    var $ = function (i) { return document.getElementById(i); };
    function say(t, ok) { $('cwMsg').textContent = t || ''; $('cwMsg').className = ok ? 'ok' : ''; }
    say(message, true);
    $('cwEye').onclick = function () {
      var on = $('cwPass').type === 'password'; $('cwPass').type = on ? 'text' : 'password';
      this.setAttribute('aria-pressed', String(on));
    };
    $('cwForgot').onclick = function () { say('To reset your password, contact support: +1 (980) 265-4101 or Cashworldcasino@gmail.com', true); };
    ov.querySelector('form').onsubmit = function (e) {
      e.preventDefault();
      var u = $('cwUser').value.trim(), p = $('cwPass').value, keep = $('cwRem').checked;
      if (!u || !p) { say('Enter your CashWorld username and password.'); return; }
      $('cwGo').disabled = true; say('Signing in…', true);
      post('/api/auth/login', { username: u, password: p }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || !j.accessToken) throw { shown: r.status === 401 ? 'Wrong username or password.' : (j.error || j.message || 'Could not sign in. Try again.') };
          clear();
          set(sessionStorage, 'cwToken', j.accessToken);
          set(keep ? localStorage : sessionStorage, 'cwRefresh', j.refreshToken);
          location.replace(location.pathname);
        });
      }).catch(function (err) {
        say((err && err.shown) || 'Can’t reach CashWorld. Check your connection and try again.');
        $('cwGo').disabled = false;
      });
    };
  }
  function signOut() {
    var rt = get(sessionStorage, 'cwRefresh') || get(localStorage, 'cwRefresh'), t = get(sessionStorage, 'cwToken');
    clear();
    if (rt && t) fetch(API + '/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify({ refreshToken: rt }), keepalive: true }).catch(function () {});
    location.replace('/');
  }
  if (/play\.html$/.test(location.pathname)) { location.replace('/' + location.search); return; }   // old offline practice copy
  window.CWAuth = { refresh: refresh, showLogin: showLogin, signOut: signOut };

  if (new URLSearchParams(location.search).get('token') || get(sessionStorage, 'cwToken')) return;
  function start() {
    // "Remember me": sign back in quietly; otherwise show the sign-in page.
    if (!get(localStorage, 'cwRefresh') && !get(sessionStorage, 'cwRefresh')) { showLogin(); return; }
    refresh().then(function (t) { if (t) location.replace(location.pathname); else showLogin(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* CashWorld mode: the games are live on the CashWorld backend, so practice wording is swapped for live wording.
   Runs only when a CashWorld session token is present. Text-only; the server decides every spin and shot. */
(function () {
  var hasToken = /[?&]token=/.test(location.search) || !!sessionStorage.getItem('cwToken');
  if (!hasToken) return;
  var swaps = [
    ['PRACTICE · NO CASH VALUE', 'CASHWORLD · LIVE'],
    ['PRACTICE · NO REAL MONEY', 'CASHWORLD · LIVE'],
    ['DEMO • NO REAL MONEY • NOT REDEEMABLE', 'CASHWORLD · LIVE'],
    ['Practice table ready', 'Live table ready'],
    ['Practice points', 'Points'],
    ['practice points', 'points'],
    ['PRACTICE POINTS', 'POINTS'],
    ['SESSION POINTS', 'SESSION POINTS']
  ];
  var hideIf = ['Every spin is free', 'Spins are free', 'Every spin is free.'];
  function clean(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var n;
    while ((n = walker.nextNode())) {
      var t = n.nodeValue, o = t;
      for (var i = 0; i < swaps.length; i++) t = t.split(swaps[i][0]).join(swaps[i][1]);
      if (t !== o) n.nodeValue = t;
    }
    document.querySelectorAll('p, li, td, div, section').forEach(function (el) {
      if (el.dataset.cwHidden) return;
      var txt = el.textContent || '';
      for (var j = 0; j < hideIf.length; j++) {
        if (txt.indexOf(hideIf[j]) !== -1 && el.children.length <= 2) { el.style.display = 'none'; el.dataset.cwHidden = '1'; break; }
      }
    });
    document.querySelectorAll('table').forEach(function (tb) {
      if ((tb.textContent || '').indexOf('Practice points') !== -1 && !tb.dataset.cwHidden) { tb.style.display = 'none'; tb.dataset.cwHidden = '1'; }
    });
  }
  var pending = false;
  function schedule() {
    if (pending) return; pending = true;
    setTimeout(function () { pending = false; clean(document.body); }, 150);
  }
  function start() {
    clean(document.body);
    new MutationObserver(schedule).observe(document.body, { subtree: true, childList: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
