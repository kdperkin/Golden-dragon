'use strict';
// ============================================================
//  Golden Dragon in CashWorld mode: full-screen table with floating controls, and Game Lobby 2 on the owner's art.
//  Every number comes from the CashWorld backend (balance stream, GET /api/arcade/live). Every button does something;
//  controls that did nothing on a real-money table (freeze, power shot, missions, computer seats) are not shown.
//  Started by cashworld.js once the player's balance has loaded.
// ============================================================
(function () {
  const $ = id => document.getElementById(id);
  const whole = n => { const v = Math.round((n || 0) * 100) / 100, c = v % 1 ? 2 : 0; return '$' + v.toLocaleString('en-US', { minimumFractionDigits: c, maximumFractionDigits: c }); };   // cents only when there are any
  const W = 1672, H = 941;                                   // size of the lobby art
  let rail = null;
  let CW, live = { pots: null, winners: [], biggestToday: 0, me: { wonToday: null, betToday: 0 } };
  const put = (id, t) => { const e = $(id); if (e && e.textContent !== t) e.textContent = t; };
  function el(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) { if (k === 'onclick') e.onclick = v; else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v); }
    e.append(...kids.filter(x => x != null)); return e;
  }

  const CSS = `
html.cw body{padding:0}
html.cw #game{width:min(100vw,calc(100dvh*var(--ar)));aspect-ratio:var(--ar);border:0;box-shadow:none;background:#12061e;--it:env(safe-area-inset-top);--ir:env(safe-area-inset-right);--ib:env(safe-area-inset-bottom);--il:env(safe-area-inset-left)}
html.cw.rotate #game{width:min(100dvh,calc(100vw*var(--ar)));--it:env(safe-area-inset-right);--ir:env(safe-area-inset-bottom);--ib:env(safe-area-inset-left);--il:env(safe-area-inset-top)}
html.cw .hud-top,html.cw .hud-bottom,html.cw .side,html.cw .station,html.cw #roomBanner,html.cw #bossPanel,html.cw #mission,html.cw #hint,html.cw #cinematicLabel{display:none!important}
html.cw #table{left:0;top:0;width:100%;height:100%;box-shadow:none}
html.cw #notice{top:22%}
#cwHud{position:absolute;inset:0;z-index:5;pointer-events:none;font-family:system-ui;color:#fff}
#cwHud>*{position:absolute;pointer-events:auto}
#game #cwHud button,#game .cwpanel button{min-height:0;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#game #cwHud .fab{width:52px;height:52px;padding:0;border-radius:50%;border:2px solid #ffe08a;background:#2a0b45c9;color:#ffe9a8;box-shadow:0 3px 10px #0009;display:grid;place-items:center;align-content:center;gap:1px;font:800 9px/1 system-ui;letter-spacing:.06em;text-shadow:none}
#game #cwHud .fab svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
#game #cwHud .fab[aria-pressed=true]{background:#ffc93a;color:#3a1500;border-color:#fff}
#game #cwHud .fab:active{transform:scale(.94)}
#hudMenu{left:calc(10px + var(--il));top:calc(10px + var(--it))}
#cwHud .top{left:50%;top:calc(8px + var(--it));transform:translateX(-50%);pointer-events:none}
#cwHud .right{right:calc(10px + var(--ir));bottom:calc(12px + var(--ib));display:grid;gap:10px}
.pillbox{display:flex;align-items:center;gap:10px;height:44px;padding:0 6px 0 14px;border-radius:99px;border:2px solid #ffd873;background:#1c0730d9;box-shadow:0 3px 10px #0009;white-space:nowrap}
.pillbox small{display:block;font:800 9px/1 system-ui;letter-spacing:.1em;color:#ffd98a}.pillbox b{display:block;font:900 18px/1.1 system-ui;font-variant-numeric:tabular-nums}
#game #cwHud .mini{width:36px;height:36px;padding:0;border-radius:50%;border:2px solid #fff2b8;background:linear-gradient(#ffd64f,#e08a12);color:#3a1500;font:900 22px/1 system-ui;box-shadow:none;text-shadow:none}
#game #cwHud .mini.add{background:linear-gradient(#5be36b,#0f8a2a);color:#fff}
#cwHud .bal{left:calc(10px + var(--il));bottom:calc(12px + var(--ib))}
#cwHud .betbox{left:calc(50% + 74px);bottom:calc(12px + var(--ib));padding:0 5px;gap:8px}.betbox div{min-width:46px;text-align:center}
#cwHud .won{right:calc(10px + var(--ir));top:calc(10px + var(--it));padding:0 16px;pointer-events:none;height:42px}
#hudPop{left:calc(24px + var(--il));bottom:calc(62px + var(--ib));font:900 26px system-ui;color:#7dff8a;text-shadow:0 2px 4px #000;pointer-events:none;opacity:0}
#hudPop.go{animation:cwPop 1.6s ease-out}@keyframes cwPop{0%{opacity:0;transform:translateY(14px)}15%{opacity:1;transform:none}75%{opacity:1}100%{opacity:0;transform:translateY(-14px)}}
.cwpanel{position:absolute;inset:0;z-index:40;display:grid;place-items:center;background:#0009;font:600 14px/1.35 system-ui;color:#fff}
.cwpanel>div{position:relative;width:min(460px,88%);max-height:90%;overflow:auto;-webkit-overflow-scrolling:touch;padding:14px 18px 16px;border-radius:18px;border:2px solid #ffd873;background:linear-gradient(#34104f,#17062a);box-shadow:0 10px 40px #000}
.cwpanel h2{margin:0 36px 10px 0;font:900 19px system-ui;color:#ffe08a}.cwpanel p{margin:0 0 10px;color:#e7dcf5}
#game .cwpanel .x{position:absolute;right:10px;top:8px;width:36px;height:36px;padding:0;border:0;background:none;box-shadow:none;color:#fff;font:700 26px/1 system-ui}
.cwpanel .lbhead{display:flex;align-items:center;gap:7px;margin:-2px 0 10px;font:900 13px system-ui;letter-spacing:.1em;color:#7dffa0}.cwpanel .lbsub{margin-left:auto;color:#d9c4f5;letter-spacing:0;font-weight:700}
.cwpanel .lbtabs{display:flex;gap:7px;margin:0 0 10px}#game .cwpanel .lbtab,.cwpanel .lbtab{flex:1;min-height:40px;margin:0;border-radius:11px;border:1.5px solid #8a5fb8;background:#ffffff10;color:#e6d6ff;font:800 14px system-ui;box-shadow:none}.cwpanel .lbtab[aria-pressed=true]{background:linear-gradient(#ffd24a,#e08e00)!important;color:#3a1b00!important;border-color:#ffe99a}.cwpanel .lbnote{margin:0 0 9px;font:600 13px/1.35 system-ui;color:#ffe9a0}
.cwpanel .lbdot{width:9px;height:9px;border-radius:50%;background:#3dff7a;box-shadow:0 0 9px #3dff7a;animation:lbdot 1.6s infinite}@keyframes lbdot{50%{opacity:.35}}
.cwpanel .lbrow{display:flex;align-items:center;gap:10px;margin:0 0 6px;padding:6px 14px 6px 8px;border-radius:12px;border:1.5px solid #8a5fb8;background:#ffffff12;color:#fff}
.cwpanel .lbrank{flex:none;width:28px;height:28px;display:grid;place-items:center;border-radius:50%;font:900 14px system-ui;background:#3a1b63;color:#d9c4f5}
.cwpanel .lbface{flex:none;width:32px;height:32px;display:grid;place-items:center;border-radius:50%;font:900 15px system-ui;background:linear-gradient(#7b48c9,#3f1c80);border:2px solid #c9a0ff}
.cwpanel .lbwho{flex:1;min-width:0;font:800 15px/1.2 system-ui}.cwpanel .lbwho small{display:block;font:600 12px/1.3 system-ui;color:#cbb6ea}.cwpanel .lbwin{font:900 18px system-ui;color:#ffe45a;font-variant-numeric:tabular-nums}
.cwpanel .p1{border-color:#ffd24a;background:linear-gradient(90deg,#8a5a0099,#ffffff10);box-shadow:0 0 14px #ffb80055}.cwpanel .p1 .lbrank{background:linear-gradient(#fff3a8,#e79a00);color:#4a2500}.cwpanel .p1 .lbwin{font-size:22px}
.cwpanel .p2{border-color:#d5dfee}.cwpanel .p2 .lbrank{background:linear-gradient(#fff,#8fa0b8);color:#26324a}.cwpanel .p3{border-color:#e0935a}.cwpanel .p3 .lbrank{background:linear-gradient(#ffc79a,#a3501a);color:#3b1600}
.cwpanel .lbrow.new{animation:lbnew 1.2s}@keyframes lbnew{0%{transform:scale(.94);background:#ffd24a88}100%{transform:none}}@media (prefers-reduced-motion:reduce){.cwpanel .lbdot,.cwpanel .lbrow.new{animation:none}}
#game .cwpanel .row{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:46px;margin:0 0 7px;padding:8px 14px;border-radius:12px;border:1.5px solid #8a5fb8;background:#ffffff14;box-shadow:none;color:#fff;font:700 15px system-ui;text-align:left;text-shadow:none;text-decoration:none}
.cwpanel .row b{color:#ffe08a;font-variant-numeric:tabular-nums}.cwpanel .row small{display:block;font:600 12px system-ui;color:#cdb9e6}.cwpanel .row b.up{color:#7dff8a}
.cwpanel .bar{height:12px;border-radius:9px;background:#0007;overflow:hidden;margin:4px 0 12px}.cwpanel .bar i{display:block;height:100%;background:linear-gradient(90deg,#ffb52a,#ffe88a)}
@media(min-width:1100px) and (min-height:600px){#cwHud>*,.cwpanel>div{zoom:1.4}}
/* Antique-gold bezels. Geometry follows the table, even in rotated portrait. */
#cwHud{container-type:inline-size;--cut:polygon(0 50%,5% 16%,12% 16%,16% 0,84% 0,88% 16%,95% 16%,100% 50%,95% 84%,88% 84%,84% 100%,16% 100%,12% 84%,5% 84%)}
#cwHud>*,#cwHud .cwpots span{zoom:1}
#cwHud .top{width:65%;top:calc(.65cqw + var(--it));filter:drop-shadow(0 .25cqw .25cqw #100019)}
#cwHud .cwpots{gap:.28cqw}
#cwHud .cwpots span,#cwHud .pillbox,#cwHud #hudPop,#game #cwJackpot>div,#game #cwNote{
 isolation:isolate;clip-path:var(--cut,polygon(0 50%,6% 12%,15% 12%,18% 0,82% 0,85% 12%,94% 12%,100% 50%,94% 88%,85% 88%,82% 100%,18% 100%,15% 88%,6% 88%));
 background:linear-gradient(#fff8ab,#ffbe29 25%,#a74f05 50%,#ffe980 70%,#a24b04);border:none;border-radius:0;color:#ffda63;text-shadow:0 .14cqw .13cqw #290400}
#cwHud .cwpots span:before,#cwHud .pillbox:before,#cwHud #hudPop:before,#game #cwJackpot>div:before,#game #cwNote:before{
 content:"";position:absolute;inset:.24cqw .35cqw;clip-path:inherit;z-index:-1;background:radial-gradient(ellipse at top,var(--tone,#602036),#1c0926 71%);box-shadow:inset 0 0 .7cqw #080315}
#cwHud .cwpots span{position:relative;flex:1;min-width:0;justify-content:center;height:5.1cqw;padding:0;font:900 1.13cqw/1.2 system-ui;color:#fff8db;overflow:hidden}
#cwHud [data-t=minor]{--tone:#116398}#cwHud [data-t=major]{--tone:#8026b0}#cwHud [data-t=grand]{--tone:#c51f28}#cwHud [data-t=mega]{--tone:#be4f08}
#cwHud .cwpots b{font:950 1.85cqw/1.14 system-ui;font-variant-numeric:tabular-nums;color:#ffdc60;white-space:nowrap;text-shadow:0 .15cqw #722200,0 0 .45cqw #ff8e0044}
#cwHud .cwpots b.long{font-size:1.29cqw}
#cwHud .pillbox{height:6.5cqw;gap:.6cqw;justify-content:center;padding:0 1.55cqw;text-align:center}
#cwHud .pillbox small{font:850 1.1cqw/1.25 system-ui;letter-spacing:.05em}
#cwHud .pillbox b{font-size:1.9cqw;line-height:1.08}
#cwHud .bal{bottom:calc(.8cqw + var(--ib));left:calc(.6cqw + var(--il));width:26cqw;height:8.1cqw}
#cwHud .bal>div{width:15.2cqw}
#cwHud #hudPlayer{white-space:nowrap;display:block;overflow:hidden;text-overflow:ellipsis;font:bold 1.37cqw/1.25 system-ui;color:white}
#cwHud .betbox{bottom:calc(.8cqw + var(--ib));left:58%;width:25cqw}
#cwHud .betbox div{min-width:9cqw}
#cwHud .won{right:calc(.5cqw + var(--ir));top:calc(.65cqw + var(--it));width:14.4cqw;height:5.1cqw}
#cwHud .won b{font-size:1.58cqw}
#cwHud .right{bottom:calc(.9cqw + var(--ib));right:calc(1cqw + var(--ir));gap:.8cqw}
#game #cwHud .fab,#game #cwHud .mini{border:.26cqw solid #ffdf77;background:radial-gradient(circle at 45% 16%,#92efff,#165ad2 48%,#191150 84%);color:white;box-shadow:inset 0 .22cqw .26cqw #fff8,0 .27cqw .3cqw #160612;line-height:1;text-shadow:0 .12cqw .18cqw #170219}
#game #cwHud .fab{width:min(6.1cqw,86px);height:min(6.1cqw,86px);font-size:1.25cqw}
#game #cwHud .fab svg{width:2.6cqw;height:2.6cqw}
#game #cwHud .fab[aria-pressed=true]{background:radial-gradient(circle at 40% 15%,#fffc96,#dd430a 56%,#7f1010);border-color:#fff6af}
#game #cwHud .mini{width:4.85cqw;height:4.85cqw;font-size:2.7cqw;background:radial-gradient(circle at 45% 18%,#adff85,#0f982d 52%,#064419)}
#game #cwHud .mini:disabled{filter:grayscale(.88);opacity:.6}
#game #cwHud .mini:active{transform:scale(.93)}
#cwHud #hudPop{left:2cqw;bottom:calc(9.5cqw + var(--ib));padding:.9cqw 2.8cqw;font:950 2cqw system-ui}
#cwHud #hudMenu{left:calc(1cqw + var(--il));top:calc(.7cqw + var(--it))}
#cwHud #hudHistory{left:calc(7.8cqw + var(--il));top:calc(.7cqw + var(--it))}#game #cwHud #hudHistory{font-size:.98cqw;letter-spacing:0}
/* The side jackpots scale with the table and start below the buttons. */
#cwHud .jrail{width:12.6cqw;gap:.8cqw}#cwHud .jrail.l{left:calc(.9cqw + var(--il));top:calc(8.2cqw + var(--it))}#cwHud .jrail.r{right:calc(.9cqw + var(--ir));top:calc(7cqw + var(--it))}
#cwHud .jcard{padding:.65cqw .5cqw .75cqw;border-radius:1.3cqw}#cwHud .jcard small{font-size:1.22cqw}#cwHud .jcard b{font-size:2.15cqw}#cwHud .jcard i{font-size:1.1cqw}
#game #cwHud button:focus-visible{outline:.25cqw solid white;outline-offset:.15cqw}
@media(prefers-reduced-motion:reduce){#cwHud #hudPop.go{animation:stillWin 1.6s}@keyframes stillWin{from,to{opacity:1}}}

/* Lobby 2 */
html.cw #lobbyPage{background:#14061f}
html.cw #lobbyPage::before{content:'';position:absolute;inset:-20px;background:url(assets/lobby-theme-2.jpg) center/cover;filter:blur(16px) brightness(.45)}
html.cw #themeStage{inset:auto;left:50%;top:50%;transform:translate(-50%,-50%);width:min(100%,calc(100cqh*1.7768));aspect-ratio:1672/941;background:url(assets/lobby-theme-2.jpg) 0 0/100% 100%;container-type:inline-size}
html.cw #front{container-type:size}
#themeStage .t{position:absolute;display:flex;align-items:center;justify-content:center;gap:.6em;pointer-events:none;white-space:nowrap;color:#fff;font:900 2cqw/1 system-ui;text-shadow:0 .12cqw .2cqw #000;font-variant-numeric:tabular-nums}
#themeStage .t em{font-style:normal;color:#ffe45a}#themeStage .t.s{font-size:1.45cqw}#themeStage .t.l{justify-content:flex-start}#themeStage .t.r{justify-content:flex-end}#themeStage .t.g{color:#5dff9a;font-size:1.12cqw}
#themeStage .fav{font-size:3cqw;color:#ff3b4e;text-shadow:none}
#game #themeStage .hs{box-shadow:none;min-height:0}#game #themeStage .hs:active{background:#fff2}`;

  // ---------- Panels ----------
  function stopFiring() {
    if (window.GDFront.active) return;
    held = false;
    pendingTap = 0;
    if (auto) $('auto').click();
  }
  function panel(title, ...body) {
    stopFiring();
    document.querySelector('.cwpanel')?.remove();
    const p = el('section', { class: 'cwpanel', role: 'dialog', 'aria-label': title });
    const box = el('div', {}, el('h2', {}, title), el('button', { class: 'x', 'aria-label': 'Close', onclick: () => p.remove() }, '×'), ...body);
    p.append(box); p.onclick = e => { if (e.target === p) p.remove(); };
    $('game').append(p); return box;
  }
  const close = () => document.querySelector('.cwpanel')?.remove();
  const row = (label, value, onclick, sub, up) => el(onclick ? 'button' : 'div', { class: 'row', onclick }, el('span', {}, label, sub ? el('small', {}, sub) : null), value != null ? el('b', { class: up ? 'up' : null }, value) : null);
  const go = url => () => { setTimeout(() => { location.href = url; }, 160); };   // the button's click is heard first
  const ARCADE = 'https://www.cashworldarcade.com';

  const GAMES = [
    { id: 'mummy', name: 'Cleopatra’s Mummy', kind: 'Fish table', play: () => GDShell.enter(0) },
    { id: 'dynasty', name: 'Golden Dynasty', kind: '243-ways slot', play: go('fortune-ways.html') },
    { id: 'slots', name: 'Golden Slots', kind: 'Slot machines', play: go('slots.html') },
  ];
  const PLAY = Object.fromEntries(GAMES.map(g => [g.id, g.play]));
  const fav = new Set((() => { try { return JSON.parse(localStorage.getItem('gdFav') || '[]'); } catch { return []; } })());
  function toggleFav(id) { fav.has(id) ? fav.delete(id) : fav.add(id); try { localStorage.setItem('gdFav', JSON.stringify([...fav])); } catch {} drawFavs(); }
  function drawFavs() { for (const id of ['mummy', 'dynasty', 'slots']) put('fav-' + id, fav.has(id) ? '♥' : ''); }
  function games(onlyFav) {
    const list = GAMES.filter(g => !onlyFav || fav.has(g.id));
    panel(onlyFav ? 'Your favorites' : 'All games', ...(list.length ? list.map(g => row(g.name, 'PLAY', () => { close(); g.play(); }, g.kind)) : [el('p', {}, 'No favorites yet. Tap the heart under a game to add it.')]));
  }
  // The live leaderboard: real wins of this week from the server, every account the same (test accounts too, by really playing).
  // Never put made-up names or wins in here: players bet real money next to it. Refreshes by itself while it is open.
  async function winners() {
    const tab = (t, bot) => el('button', { class: 'lbtab', 'aria-pressed': 'false', onclick: () => { bots = bot; shown = ''; mark(); paint(); } }, t), real = tab('Real wins', false), league = tab('Practice League', true), tabs = el('div', { class: 'lbtabs' }, real, league);
    let bots = false; const mark = () => { real.setAttribute('aria-pressed', String(!bots)); league.setAttribute('aria-pressed', String(bots)); sub.textContent = bots ? 'Computer players' : 'Top wins this week'; };
    const sub = el('span', { class: 'lbsub' });
    const list = el('div', { class: 'lb', 'aria-live': 'polite' }), box = panel('Leaderboard', tabs, el('div', { class: 'lbhead' }, el('span', { class: 'lbdot' }), el('span', {}, 'LIVE'), sub), list); mark();
    let shown = '';
    // The sandbox (sandbox-league.js): never mixed with real wins, always says what it is.
    const paintBots = () => list.replaceChildren(el('p', { class: 'lbnote' }, 'Computer players with 100 practice points a day and boosted odds. Not real players, not real money.'), ...PracticeLeague.standings().map((w, i) => el('div', { class: 'lbrow p' + (i + 1) },
      el('b', { class: 'lbrank' }, String(i + 1)), el('span', { class: 'lbface' }, w.name.slice(0, 1)), el('span', { class: 'lbwho' }, w.name, el('small', {}, w.out ? 'Out of points until tomorrow' : w.shots + ' shots today · best catch ' + w.best + ' pts')), el('b', { class: 'lbwin' }, w.points.toLocaleString('en-US') + ' pts'))));
    const paint = () => {
      if (bots) return paintBots();
      const key = JSON.stringify(live.winners); if (key === shown) return; const first = !shown, before = new Set(shown ? JSON.parse(shown).map(w => w.name + w.at) : []); shown = key;
      list.replaceChildren(...(live.winners.length ? live.winners.map((w, i) => el('div', { class: 'lbrow p' + (i + 1) + (!first && !before.has(w.name + w.at) ? ' new' : '') },
        el('b', { class: 'lbrank' }, String(i + 1)), el('span', { class: 'lbface' }, w.name.slice(0, 1).toUpperCase()),
        el('span', { class: 'lbwho' }, w.name, el('small', {}, w.game + ' · ' + new Date(w.at).toLocaleDateString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }))),
        el('b', { class: 'lbwin' }, whole(w.amount)))) : [el('p', {}, 'No wins yet this week. Be the first!')]));
    };
    await pull(); paint();
    const timer = setInterval(async () => { if (!box.isConnected || !list.isConnected || box.closest('[hidden]')) return clearInterval(timer); if (document.hidden) return; await pull(); paint(); }, 10000);
  }
  const LABEL = { GAME_LOSS: 'Bet', GAME_WIN: 'Win', PURCHASE: 'Funds added', REDEMPTION: 'Redeemed' };
  async function history() {
    const box = panel('Your history'), wait = el('p', {}, 'Loading…'); box.append(wait);
    try {
      const { transactions } = await CW.api('/api/wallet/transactions?limit=30'); wait.remove();
      const list = transactions.filter(t => t.coinType === 'POINTS');
      box.append(...(list.length ? list.map(t => { const up = t.balanceAfter >= t.balanceBefore; return row(t.note || LABEL[t.type] || 'Balance change', (up ? '+' : '−') + whole(t.amount), null, new Date(t.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' · balance ' + whole(t.balanceAfter), up); }) : [el('p', {}, 'Nothing here yet.')]));
    } catch (e) { wait.textContent = e.message; }
  }
  // the level badge shows a real number or stays on LV 1 (never "undefined" when the server answer is missing or late)
  const lv = p => { const n = Number(p && p.level); put('tLevel', 'LV ' + (Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1)); };
  async function level() {
    const box = panel(CW.username), wait = el('p', {}, 'Loading…'); box.append(wait);
    try {
      const p = await CW.api('/api/player/progress'); wait.remove(); lv(p);
      const bar = el('div', { class: 'bar' }, el('i')); bar.firstChild.style.width = Math.round((p.xpIntoLevel || 0) / (p.xpPerLevel || 1) * 100) + '%';
      box.append(row('Level ' + (Number(p.level) || 1), (p.xpIntoLevel || 0) + ' / ' + (p.xpPerLevel || '—') + ' XP'), bar, row('Missions done', (p.missionsDone || 0) + ' / ' + (p.missionsTotal || 0)), row('Bet today', whole(live.me.betToday)), row('Won today', whole(live.me.wonToday)));
    } catch (e) { wait.textContent = e.message; }
    box.append(row('Sign out', null, () => CWAuth.signOut()));
  }
  function help() {
    panel('Need help?', el('p', {}, 'Tap a fish to shoot it. Hold to keep firing. Each shot costs your bet, and wins go straight to your CashWorld balance.'),
      el('p', {}, 'AUTO keeps firing. LOCK keeps aiming at one fish. Every result is decided by the CashWorld server, so aiming does not change your odds.'),
      el('a', { class: 'row', href: 'tel:+19802654101' }, 'Call support', el('b', {}, '(980) 265-4101')), el('a', { class: 'row', href: 'mailto:Cashworldcasino@gmail.com' }, 'Email support'));
  }
  async function toggleSound(b) { try { await sound.enable(!sound.enabled); } catch {} b.querySelector('b').textContent = sound.enabled ? 'ON' : 'OFF'; }
  function menu() {
    const inGame = !window.GDFront.active, full = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    const S = window.GDSound, onOff = v => v ? 'ON' : 'OFF';
    const s = row(S ? 'Sound effects' : 'Sound', onOff(S ? S.fx : sound.enabled), () => toggleSound(s));
    const songRow = S ? row('Next song', S.songName, () => { S.next(); songRow.querySelector('b').textContent = S.songName; music.querySelector('b').textContent = 'ON'; }) : null;
    const music=S?row('Music',onOff(S.music),()=>{S.setMusic(!S.music);music.querySelector('b').textContent=onOff(S.music)}):row('Music',sound.styleName,async()=>{
      if(sound.enabled)sound.nextStyle();
      else {if(sound.style===3)sound.nextStyle();await toggleSound(s)}
      music.querySelector('b').textContent=sound.styleName;
    },'Tap to cycle tracks or turn music off');
    panel('Menu', inGame ? row('Game lobby', null, () => { close(); GDShell.lobby(); }) : null, row('Add funds', whole(CW.balance), funds), s, music, songRow,
      full ? row('Full screen', null, () => { close(); $('fullscreenButton').onclick?.(); }) : null, row('Need help?', null, help), row('CashWorld Arcade', null, go(ARCADE)), inGame ? null : row('Sign out', null, () => CWAuth.signOut()));
  }
  const funds = () => { stopFiring(); close(); CW.openFunds(false); };

  // ---------- Table HUD ----------
  const ICON = {
    menu: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    auto: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v4h-4"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg>',
  };
  function fab(id, label, icon, onclick, text) { const b = el('button', { id, class: 'fab', 'aria-label': label, onclick }); b.innerHTML = icon + (text ? text : ''); return b; }
  function buildHud() {
    const hud = el('div', { id: 'cwHud' });
    rail = JackpotRail.mount(hud);          // the four pots, down both sides
    hud.append(fab('hudMenu', 'Menu', ICON.menu, menu),
      fab('hudHistory', 'Your history', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>', history, 'HISTORY'),
      el('div', { class: 'pillbox won' }, el('div', {}, el('small', {}, 'WON TODAY'), el('b', { id: 'hudWonToday' }, '—'))),
      el('div', { class: 'pillbox bal' }, el('div', {}, el('span', { id:'hudPlayer', title:CW.username }, CW.username), el('small', {}, 'BALANCE'), el('b', { id: 'hudBal' }, '')), el('button', { class: 'mini add', 'aria-label': 'Add funds', onclick: funds }, '+')),
      el('div', { id: 'hudPop' }),
      el('div', { class: 'pillbox betbox' }, el('button', { id:'hudLower', class: 'mini', 'aria-label': 'Lower bet', onclick: () => changePower(-1) }, '−'), el('div', {}, el('small', {}, 'PER SHOT'), el('b', { id: 'hudBet' }, ''), el('small', {id:'hudShots'}, '')), el('button', { id:'hudRaise', class: 'mini', 'aria-label': 'Raise bet', onclick: () => changePower(1) }, '+')),
      el('div', { class: 'right' }, fab('hudLock', 'Lock on to a fish', ICON.lock, () => $('lock').click(), 'LOCK'), fab('hudAuto', 'Auto fire', ICON.auto, () => $('auto').click(), 'AUTO')));
    $('game').append(hud);
  }
  /** Called every frame by the game loop (cheap: only writes when a value changed). */
  let lastReadout = '';
  function tick(bet) {
    const key = [CW.balance,bet,live.me.wonToday,CW.betIdx].join('|');
    if (key !== lastReadout) {
      lastReadout = key;
      const shots = Math.max(0,Math.floor(CW.balance / bet));
      put('hudShots', shots.toLocaleString('en-US') + (shots===1?' SHOT':' SHOTS'));
      $('hudLower').disabled = CW.betIdx <= 0;
      $('hudRaise').disabled = CW.betIdx >= CW.ladder.length-1;
    put('hudBal', whole(CW.balance)); put('hudBet', whole(bet)); put('hudWonToday', live.me.wonToday == null ? '—' : whole(live.me.wonToday));
    }
    for (const [a, b] of [['hudAuto', 'auto'], ['hudLock', 'lock']]) { const v = $(b).getAttribute('aria-pressed'), e = $(a); if (e && e.getAttribute('aria-pressed') !== v) e.setAttribute('aria-pressed', v); }
  }
  function won(r) {
    resultVersion++;
    live.me.wonToday = r.playerWonToday ?? live.me.wonToday;
    if (r.points > 0 && false) { const p = $('hudPop');   // owner, Dec 31: no dollar amount after a catch; the balance still goes up
      const ratio = r.cost > 0 ? r.points / r.cost : 0;
      const multiple = ratio && Number(ratio.toFixed(2))===ratio ? '  ×' + ratio : '';
      p.textContent = '+' + whole(r.points) + multiple; p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); }
    if(r.jackpots?.length) stopFiring();
    CWLive.celebrate(r.jackpots);
    if (window.GDSound && !r.jackpots?.length && r.cost > 0) GDSound.win(r.points / r.cost, { fish: true });
    if (window.GDEvents) GDEvents.win(r);
  }

  // ---------- Game Lobby 2 ----------
  const highRoller = () => panel('High Roller is locked', el('p', {}, '🔒 This room is not open yet.'));
  function buildLobby() {
    const s = $('themeStage'); s.replaceChildren();
    const at = (e, x, y, w, h) => { e.style.cssText = `left:${x / W * 100}%;top:${y / H * 100}%;width:${w / W * 100}%;height:${h / H * 100}%`; s.append(e); return e; };
    const hit = (label, x, y, w, h, fn) => at(el('button', { class: 'hs', 'aria-label': label, onclick: fn }), x, y, w, h);
    const text = (id, cls, x, y, w, h, t = '') => at(el('span', { id, class: 't ' + cls }, t), x, y, w, h);
    hit('Winners list', 48, 4, 378, 58, winners); hit('How to play', 1586, 4, 64, 60, help);
    hit('All games', 15, 228, 106, 100, () => games(false)); hit('Favorites', 15, 332, 106, 96, () => games(true)); hit('Golden Slots', 15, 432, 106, 94, PLAY.slots);
    hit('Cleopatra’s Mummy', 15, 530, 106, 96, PLAY.mummy); hit('Golden Dynasty', 15, 630, 106, 98, PLAY.dynasty); hit('More games', 134, 406, 54, 172, () => games(false));
    hit('High Roller (locked)', 188, 130, 424, 620, highRoller);
    hit('Cleopatra’s Mummy', 632, 165, 335, 592, PLAY.mummy); hit('Golden Dynasty slots', 994, 170, 308, 586, PLAY.dynasty); hit('Golden Slots card', 1330, 165, 312, 592, PLAY.slots);
    for (const [id, x] of [['mummy', 634], ['dynasty', 996], ['slots', 1334]]) { text('fav-' + id, 'fav', x, 694, 74, 64); hit('Favorite', x, 694, 74, 64, () => toggleFav(id)); }
    hit('Need help?', 20, 82, 350, 74, help); hit('Need help?', 20, 82, 150, 134, help);
    hit('Your level', 646, 770, 178, 165, level); hit('Your history', 850, 780, 145, 155, history); hit('Shop: add funds', 1030, 770, 140, 165, funds);
    hit('Leaderboard', 1188, 762, 170, 172, winners); hit('Redeem', 1384, 762, 150, 172, go(ARCADE + '/?panel=redeem')); hit('Menu', 1560, 830, 88, 86, menu);
    hit('Your account', 14, 796, 142, 140, level); hit('Add funds', 520, 800, 80, 74, funds); hit('Redeem', 520, 874, 80, 64, go(ARCADE + '/?panel=redeem'));
    text('tBar1', '', 440, 8, 700, 54); text('tBar2', 's', 1165, 8, 408, 54); text('tPlate', 's', 1024, 182, 252, 58);
    text('themeName', 's l', 172, 786, 340, 38); text('', 'g l', 184, 832, 118, 42, 'BALANCE'); text('themeBal', 's r', 352, 832, 160, 42); text('', 'g l', 184, 884, 118, 42, 'WON TODAY'); text('tWon', 's r', 352, 884, 160, 42);
    text('', 's', 1080, 712, 180, 44, 'SLOTS'); text('tLevel', 's', 732, 862, 80, 32); text('', 's', 650, 902, 170, 32, 'MY LEVEL'); text('', 's', 850, 902, 145, 32, 'HISTORY'); text('', 's', 1384, 902, 150, 32, 'REDEEM');
    drawFavs(); drawBars();
  }
  function bar(id, label, value) { const e = $(id); if (!e) return; const t = label + '|' + value; if (e.dataset.v === t) return; e.dataset.v = t; e.replaceChildren(el('em', {}, label), value); }
  function drawBars() {
    const p = CWLive.pots;
    if (p) { bar('tBar1', 'MEGA JACKPOT', CWLive.usd(p.mega)); bar('tBar2', 'GRAND', CWLive.usd(p.grand)); bar('tPlate', 'MAJOR', CWLive.usd(p.major)); }
    else { bar('tBar1', 'YOUR BALANCE', whole(CW.balance)); bar('tBar2', 'TOP WIN TODAY', whole(live.biggestToday)); bar('tPlate', 'BETS FROM', '25¢'); }
    put('themeBal', whole(CW.balance)); put('themeName', CW.username); put('tWon', live.me.wonToday == null ? '—' : whole(live.me.wonToday));
  }
  let resultVersion=0, request=0;
  async function pull() {
    const id=++request, version=resultVersion, pots=CWLive.pots;
    try {
      const next=await CW.api('/api/arcade/live');
      if(id!==request || !next?.me) return;
      if(version!==resultVersion) next.me.wonToday=live.me.wonToday;
      live=next;
      // A stream event received during a poll is newer than that snapshot.
      if(CWLive.pots===pots) CWLive.setPots(live.pots);
      else drawBars();
      rail.set({ biggestToday: live.biggestToday, winners: live.winners });
    } catch {}
  }

  function start(cw) {
    CW = cw;
    document.documentElement.classList.add('cw');
    document.head.append(el('style', {}, CSS));
    buildHud(); buildLobby(); pull();
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stopFiring()});
    CWLive.onPots.push(p => { rail.set({ pots: p }); drawBars(); });
    put('tLevel', 'LV 1'); CW.api('/api/player/progress').then(lv).catch(() => {});
    setInterval(() => { if (!document.hidden) pull(); }, 30000);
    setInterval(() => { if (window.GDFront.active) drawBars(); }, 250);
  }
  window.CWHud = { start, tick, won, refresh: () => pull() };
})();
