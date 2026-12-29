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
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:#120404f2;color:#ffe9c4;font:600 16px system-ui;text-align:center;padding:20px';
    var box = document.createElement('div');
    box.style.cssText = 'max-width:440px;padding:28px;border:2px solid #d7a24a;border-radius:16px;background:#2a0c0c';
    var h = document.createElement('h2'); h.textContent = 'Sign in to play'; h.style.cssText = 'margin:0 0 10px;color:#ffd98a';
    var p = document.createElement('p'); p.textContent = 'Golden Dragon is played with your CashWorld balance. Sign in at CashWorld Arcade, then open the game from the lobby.';
    var a = document.createElement('a'); a.href = ARCADE; a.textContent = 'Go to CashWorld Arcade';
    a.style.cssText = 'display:inline-block;margin-top:14px;padding:12px 20px;border-radius:10px;background:#d7a24a;color:#2a0c0c;text-decoration:none;font-weight:800';
    box.append(h, p, a); ov.appendChild(box);
    document.body.appendChild(ov);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
})();
