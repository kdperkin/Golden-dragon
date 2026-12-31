// ============================================================
//  Live CashWorld data for the Golden Dragon pages. One stream (GET /api/balance/stream) pushes the
//  balance, the jackpot pots and jackpot wins the moment they change. Reconnects on its own; the
//  page's slower poll is the fallback. Also draws the pots strip and the jackpot win screen, so the
//  fish table, the slots and the lobby all show the same thing.
// ============================================================
(function () {
  var TIERS = ['minor', 'major', 'grand', 'mega'];
  var usd = function (n) { return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var whole = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  var state = { pots: null }, bars = [], ownUntil = 0;

  function open(api, token, onBalance, onEvent) {
    if (!window.EventSource || !token) return null;
    var es = new EventSource(api.replace(/\/$/, '') + '/api/balance/stream?token=' + encodeURIComponent(token));
    es.onmessage = function (e) {
      try { var b = JSON.parse(e.data).balance; if (typeof b === 'number') onBalance(b); } catch (err) {}
    };
    es.addEventListener('jackpots', function (e) { try { setPots(JSON.parse(e.data)); } catch (err) {} });
    es.addEventListener('jackpotwin', function (e) {
      try {
        var wins = JSON.parse(e.data).wins;
        setTimeout(function () { if (Date.now() > ownUntil) note(wins); }, 1200);   // the winner sees the full win screen instead
        if (onEvent) onEvent('jackpotwin', wins);
      } catch (err) {}
    });
    return es;
  }

  // ---- pots strip: hidden until real pots exist ----
  function setPots(p) { state.pots = p && TIERS.every(t => Number.isFinite(p[t]) && p[t]>=0) ? p : null; bars.forEach(draw); (window.CWLive.onPots || []).forEach(function (f) { f(state.pots); }); }
  // Down to a hundredth of a cent when the server sends it, so every bet is seen going in.
  function full(p, t) { return p.exact && Number.isFinite(p.exact[t]) ? '$' + p.exact[t].toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 }) : usd(p[t]); }
  function draw(bar) {
    bar.hidden = !state.pots;
    if (!state.pots) return;
    TIERS.forEach(function (tier) {
      const amount = bar.querySelector('[data-t=' + tier + '] b');
      const value = full(state.pots, tier);
      const previous = amount.textContent;
      if (previous === value) return;
      const dot = value.indexOf('.') + 3;            // after the cents: the same real amount, smaller
      amount.classList.toggle('long', dot > 10);
      if (!bar.closest('#cwHud,.cwstrip') || !previous || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        amount.textContent = value.slice(0, dot); if (value.length > dot) { const s = document.createElement('small'); s.className = 'fine'; s.textContent = value.slice(dot); amount.append(s); }
        return;
      }
      // Roll only changed places, directly to the server's digits, including resets.
      amount.replaceChildren(...Array.from(value, (digit,i) => {
        const reel = document.createElement('i');
        reel.style.cssText = 'display:inline-block;font-style:normal';
        reel.textContent = digit; if (i >= dot) reel.className = 'fine';
        if (/\d/.test(digit) && digit !== previous[i+previous.length-value.length]) {
          reel.animate?.([{transform:'translateY(-70%) rotateX(70deg)',opacity:.35},{transform:'none',opacity:1}],
            {duration:280,delay:(value.length-i)*12,easing:'ease-out',fill:'backwards'});
        }
        return reel;
      }));
    });
  }
  function css() {
    if (document.getElementById('cwLiveCss')) return;
    var s = document.createElement('style'); s.id = 'cwLiveCss';
    s.textContent = '.cwpots{display:flex;gap:6px;justify-content:center;pointer-events:none}.cwpots[hidden]{display:none}' +
      '.cwpots span{display:flex;flex-direction:column;align-items:center;min-width:72px;padding:2px 10px 3px;border-radius:10px;border:1.5px solid #ffd873;color:#fff;font:800 10px/1.15 system-ui;letter-spacing:.08em;box-shadow:0 2px 8px #000a}' +
      '.cwpots .fine{display:inline-block;font-size:.66em;font-style:normal;opacity:.8;letter-spacing:0;line-height:1}' +
      '.cwpots b{font:900 14px/1.15 system-ui;color:#fff4c2;letter-spacing:0;font-variant-numeric:tabular-nums}' +
      '.cwpots [data-t=minor]{background:#143f8fe0}.cwpots [data-t=major]{background:#561c91e0}.cwpots [data-t=grand]{background:#8f1713e0}.cwpots [data-t=mega]{background:#8f1450e0}' +
      '#cwJackpot{position:absolute;inset:0;z-index:70;display:grid;place-items:center;background:#0009;text-align:center;font-family:system-ui;animation:cwIn .25s}' +
      '#cwJackpot div{padding:18px 40px;border-radius:20px;border:4px solid #ffd873;background:radial-gradient(circle at 50% 20%,#a0251c,#3a0508);box-shadow:0 0 60px #ffb300}' +
      '#cwJackpot small{display:block;font-weight:900;font-size:20px;letter-spacing:.14em;color:#ffe9a0}#cwJackpot b{display:block;font-weight:900;font-size:58px;line-height:1.1;color:#fff3b0;text-shadow:0 3px 0 #7a3b00}' +
      '#cwNote{position:absolute;left:50%;top:16%;transform:translateX(-50%);z-index:69;padding:6px 16px;border-radius:99px;background:#2a0b45ee;border:1.5px solid #ffd873;color:#ffe9a0;font:800 14px system-ui;white-space:nowrap;pointer-events:none}@keyframes cwIn{from{opacity:0}}';
    document.head.appendChild(s);
  }
  var host = function () { return document.getElementById('game') || document.body; };
  function potsBar(parent) {
    css();
    var bar = document.createElement('div'); bar.className = 'cwpots'; bar.setAttribute('aria-label', 'Jackpots');
    bar.innerHTML = TIERS.map(function (t) { return '<span data-t="' + t + '">' + t.toUpperCase() + '<b></b></span>'; }).join('');
    parent.appendChild(bar); bars.push(bar); draw(bar);
    return bar;
  }
  /** The player's own jackpot, from the result of their bet. */
  function celebrate(wins) {
    if (!wins || !wins.length) return;
    css(); var scene = null, show = window.JackpotScene ? JackpotScene.seconds * 1000 : 5000; ownUntil = Date.now() + show;
    var old = document.getElementById('cwJackpot'); if (old) old.remove();
    var el = document.createElement('div'); el.id = 'cwJackpot'; el.setAttribute('role', 'status');
    if (host() === document.body) el.style.position = 'fixed';
    var total = wins.reduce(function (a, w) { return a + w.amount; }, 0);
    if (window.GDSound) GDSound.jackpot(wins.map(function (w) { return w.tier; }));
    el.innerHTML = '<div><small>' + wins.map(function (w) { return w.tier.toUpperCase(); }).join(' + ') + ' JACKPOT</small><b>' + whole(total) + '</b><small>PAID TO YOUR BALANCE</small></div>';
    if (window.JackpotScene) {
      el.firstElementChild.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;padding:0;border:0;opacity:0';      // read aloud; the scene draws it
      el.style.cssText += ';overflow:hidden;background:none;display:block';
      host().appendChild(el);
      scene = JackpotScene.play(el, { title: wins.map(function (w) { return w.tier.toUpperCase(); }).join(' + ') + ' JACKPOT', amount: total, tiers: wins.map(function (w) { return w.tier; }) });
    } else if (window.GDJackpotArt && document.getElementById('field')) {
      el.style.cssText += ';overflow:hidden;container-type:size;background:radial-gradient(ellipse,#632403ed,#10051afb)';
      el.firstElementChild.style.cssText = 'position:relative;top:29%;padding:1.1cqh 4cqw;border-width:0.45cqh;max-width:94%;box-sizing:border-box';
      el.querySelector('b').style.fontSize='min(8cqh,10cqw)';
      el.querySelectorAll('small').forEach(function(s){s.style.fontSize='min(2.8cqh,3.2cqw)'});
      window.GDJackpotArt(el);
    }
    el.onclick = function () { el.remove(); if (scene) scene.stop(); };
    if (!el.isConnected) host().appendChild(el); setTimeout(function () { el.remove(); }, show);
    try { if (!window.JackpotScene) window.SlotShow?.jackpot(el); } catch { /* keep the credited amount visible */ }
  }
  function note(wins) {
    css(); var old = document.getElementById('cwNote'); if (old) old.remove();
    var el = document.createElement('div'); el.id = 'cwNote';
    if (host() === document.body) el.style.position = 'fixed';
    el.textContent = wins.map(function (w) { return w.tier.toUpperCase() + ' jackpot just hit: ' + whole(w.amount); }).join('  ·  ');
    host().appendChild(el); setTimeout(function () { el.remove(); }, 4000);
  }
  window.CWLive = { open: open, potsBar: potsBar, setPots: setPots, celebrate: celebrate, onPots: [], usd: usd, get pots() { return state.pots; } };
})();
