// ============================================================
//  CashWorld sign-in gate. Golden Dragon is played only from CashWorld Arcade, with the player's balance.
//  If the page has no arcade session (no ?token= and no saved session), show a sign-in screen
//  that sends the player to the arcade. The demo / practice login is not offered.
// ============================================================
(function () {
  var ARCADE = 'https://www.cashworldarcade.com';
  var hasSession = false;
  try {
    hasSession = !!new URLSearchParams(location.search).get('token') || !!sessionStorage.getItem('cwToken');
  } catch (e) {}
  if (hasSession) return;

  function show() {
    var ov = document.createElement('div');
    ov.id = 'cwGate';
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:flex-end;justify-content:center;background:#120404 url(assets/splash.jpg) center top/contain no-repeat;color:#ffe9c4;font:600 16px system-ui;text-align:center;padding:20px';
    var box = document.createElement('div');
    box.style.cssText = 'max-width:420px;width:100%;margin-bottom:6vh;padding:24px 22px;border:2px solid #e3b25b;border-radius:18px;background:linear-gradient(#2a0c0cee,#120404ee);box-shadow:0 0 22px rgba(255,200,80,.35)';
    var h = document.createElement('h2'); h.textContent = 'Sign in to play'; h.style.cssText = 'margin:0 0 10px;color:#ffd98a;font-family:Georgia,serif;letter-spacing:.04em';
    var p = document.createElement('p'); p.textContent = 'Golden Dragon is played with your CashWorld balance. Sign in at CashWorld Arcade, then open the game from the lobby.';
    var a = document.createElement('a'); a.href = ARCADE; a.textContent = 'Sign in with CashWorld';
    a.style.cssText = 'display:inline-block;margin-top:16px;padding:14px 24px;border-radius:12px;background:linear-gradient(#ffe39a,#d7a24a);color:#2a0c0c;text-decoration:none;font-weight:900;letter-spacing:.06em;box-shadow:0 0 14px rgba(255,200,80,.5)';
    box.append(h, p, a); ov.appendChild(box);
    document.body.appendChild(ov);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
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
