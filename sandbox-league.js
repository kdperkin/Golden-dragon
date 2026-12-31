// ============================================================
//  Practice League: a small sandbox of computer players (owner, 2026-12-31). Each gets 100 practice points a day (Eastern time)
//  and plays the fish table by itself with better odds than the real games. Shown in its own leaderboard tab, always marked as
//  computer players with practice points. It never touches wallets, the ledger, the pots or the real leaderboard.
//  No storage: the day's play comes from the date, so every screen shows the same standings at the same moment.
//    PracticeLeague.standings(new Date()) -> [{ name, points, best, bestAt, shots, out }] best first
// ============================================================
(function (root) {
  'use strict';
  const START = 100, PAYBACK = 1.12, EVERY = 75;                 // points a day, average payback (real games are below 1), seconds between shots
  const NAMES = ['Koi Bot', 'Ruby Bot', 'Nova Bot', 'Jade Bot', 'Ankh Bot', 'Comet Bot', 'Scarab Bot', 'Pearl Bot', 'Blaze Bot', 'Lotus Bot'];
  const PAYS = [2, 2, 2, 3, 3, 5, 5, 8, 12, 15, 25, 30, 40, 50];
  function clock(now) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(now).map(x => [x.type, x.value]));
    return { day: p.year + '-' + p.month + '-' + p.day, sec: +p.hour * 3600 + +p.minute * 60 + +p.second };
  }
  function random(text) {
    let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    return () => { h = (h + 0x6D2B79F5) >>> 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function play(name, day, sec) {
    const r = random(day + name), first = Math.floor(r() * EVERY), me = { name, points: START, best: 0, bestAt: null, shots: 0, out: false };
    for (let t = first; t <= sec; t += EVERY) {
      if (r() < .45) continue;                                   // takes breaks
      if (me.points < 1) { me.out = true; break; }
      const pay = PAYS[Math.floor(r() * PAYS.length)]; me.points -= 1; me.shots++;
      if (r() < PAYBACK / pay) { me.points += pay; if (pay > me.best) { me.best = pay; me.bestAt = t; } }
    }
    return me;
  }
  const standings = (now = new Date()) => { const c = clock(now); return NAMES.map(n => play(n, c.day, c.sec)).sort((a, b) => b.points - a.points || b.best - a.best || (a.name < b.name ? -1 : 1)); };
  root.PracticeLeague = { standings, START, PAYBACK, NAMES };
  if (typeof module !== 'undefined') module.exports = root.PracticeLeague;
})(typeof window !== 'undefined' ? window : globalThis);
