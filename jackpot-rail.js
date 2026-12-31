// ============================================================
//  Jackpot numbers down both sides of the shooting games. The same file is used by Golden Dragon and Galaxy Raid
//  (cashworld-backend public/game/jackpot-rail.js): keep the two copies the same.
//  Every number is real. Pots on: the four live pots, rolling up from the last real amount to the new one.
//  Pots off: the top win today and this week's top wins. Nothing to show: nothing is drawn. Taps pass straight through.
//    const rail = JackpotRail.mount(parent); rail.set({ pots, biggestToday, winners })
// ============================================================
(function () {
  var usd = function (n, c) { return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: c, maximumFractionDigits: c }); };
  var CSS = '.jrail{position:absolute;z-index:4;display:grid;gap:8px;width:112px;pointer-events:none;font-family:system-ui,sans-serif;color:#fff;text-align:center}' +
    '.jrail.l{left:calc(10px + var(--il,env(safe-area-inset-left,0px)));top:calc(74px + var(--it,0px))}.jrail.r{right:calc(10px + var(--ir,env(safe-area-inset-right,0px)));top:calc(66px + var(--it,0px))}' +
    '.jcard{position:relative;padding:6px 6px 7px;border-radius:13px;overflow:hidden;background:var(--c);border:2px solid #ffd873;box-shadow:0 0 14px var(--g),inset 0 0 14px #0007;opacity:.93}' +
    '.jcard::before{content:"";position:absolute;inset:0;background:linear-gradient(105deg,#fff0 35%,#ffffff55 50%,#fff0 65%);transform:translateX(-120%);animation:jshine 4.5s ease-in-out infinite;animation-delay:var(--d,0s)}' +
    '.jcard small{display:block;font:900 11px/1.15 system-ui;letter-spacing:.14em;color:#ffe9a0;text-shadow:0 1px 2px #000}' +
    '.jcard b{display:block;font:900 19px/1.15 system-ui;font-variant-numeric:tabular-nums;text-shadow:0 0 9px var(--g),0 2px 2px #000;white-space:nowrap}' +
    '.jcard i{display:block;font:600 10px/1.2 system-ui;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.jcard.up b{animation:jup .5s ease-out}@keyframes jup{0%{transform:scale(1)}35%{transform:scale(1.13);color:#fff3a0}100%{transform:scale(1)}}@keyframes jshine{0%,60%{transform:translateX(-120%)}90%,100%{transform:translateX(120%)}}' +
    '@media(min-width:1100px) and (min-height:600px){.jrail{zoom:1.4}}@media(prefers-reduced-motion:reduce){.jcard::before,.jcard.up b{animation:none}}';
  var LOOK = { mega: ['#8f1450', '#ff4fa0'], grand: ['#8f1713', '#ff6a3a'], major: ['#561c91', '#b66bff'], minor: ['#143f8f', '#4aa8ff'], today: ['#8a4a06', '#ffb52a'], week: ['#0e5a3a', '#3dffa0'] };

  function mount(parent) {
    if (!document.getElementById('jrailCss')) { var s = document.createElement('style'); s.id = 'jrailCss'; s.textContent = CSS; document.head.appendChild(s); }
    var side = ['l', 'r'].map(function (c) { var d = document.createElement('div'); d.className = 'jrail ' + c; parent.appendChild(d); return d; });
    var cards = {}, mode = '', data = {}, turn = 0;
    function card(where, key, title, delay) {
      var d = document.createElement('div'); d.className = 'jcard';
      d.style.cssText = '--c:' + LOOK[key][0] + 'dd;--g:' + LOOK[key][1] + '99;--d:' + delay + 's';
      d.innerHTML = '<small></small><b></b><i></i>'; d.children[0].textContent = title; d.children[2].hidden = true;
      side[where].appendChild(d); cards[key] = { d: d, b: d.children[1], sub: d.children[2], at: null, raf: 0 };
    }
    // dollars and cents large; the hundredths of a cent (real too) small beside them
    function put(b, s, cents) { if (cents < 4) { b.textContent = s; return; } b.textContent = s.slice(0, -2); var f = document.createElement('small'); f.textContent = s.slice(-2); f.style.cssText = 'display:inline;font-size:.62em;opacity:.8;letter-spacing:0;margin:0'; b.appendChild(f); }
    function roll(key, to, cents) {
      var c = cards[key]; if (!c || c.at === to) return;
      cancelAnimationFrame(c.raf);
      var from = c.at; c.at = to;
      if (from === null || to < from) { put(c.b, usd(to, cents), cents); return; }     // first look, or a pot that was just won
      c.d.classList.remove('up'); void c.d.offsetWidth; c.d.classList.add('up');
      var t0 = performance.now();
      (function step(now) { var u = Math.min(1, Math.max(0, now - t0) / 900); put(c.b, usd(from + (to - from) * u, cents), cents); if (u < 1) c.raf = requestAnimationFrame(step); })(t0);
    }
    function build(m) {
      if (m === mode) return; mode = m; cards = {}; side[0].textContent = side[1].textContent = '';
      if (m === 'pots') { card(0, 'mega', 'MEGA', 0); card(0, 'major', 'MAJOR', 1.1); card(1, 'grand', 'GRAND', .5); card(1, 'minor', 'MINOR', 1.6); }
      if (m === 'wins') { card(0, 'today', 'TOP WIN TODAY', 0); card(1, 'week', 'BIG WINS', 1); }
    }
    function week() {
      var w = data.winners || [], c = cards.week; if (!c) return;
      c.d.hidden = !w.length; if (!w.length) return;
      var x = w[turn % w.length]; c.b.textContent = usd(x.amount, 0); c.sub.hidden = false; c.sub.textContent = x.name + ' · ' + x.game;
      c.d.classList.remove('up'); void c.d.offsetWidth; c.d.classList.add('up');
    }
    function set(next) {
      for (var k in next) data[k] = next[k];
      build(data.pots ? 'pots' : data.biggestToday > 0 || (data.winners || []).length ? 'wins' : '');
      if (mode === 'pots') ['mega', 'major', 'grand', 'minor'].forEach(function (t) { var e = data.pots.exact; roll(t, e && e[t] > 0 ? e[t] : data.pots[t] || 0, e ? 4 : 2); });
      if (mode === 'wins') { cards.today.d.hidden = !(data.biggestToday > 0); roll('today', data.biggestToday || 0, 0); if (!cards.week.b.textContent) week(); }
    }
    setInterval(function () { if (mode === 'wins' && !document.hidden) { turn++; week(); } }, 4000);
    return { set: set, hide: function () { build(''); } };
  }
  window.JackpotRail = { mount: mount };
})();
