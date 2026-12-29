'use strict';
// Golden Dragon Fortune: 243-ways practice engine. Free spins, practice points only.
// No stake, balance, account or redemption. Stacked wild fills a whole reel.
(function (root) {
  const REELS = 5, ROWS = 3, WILD = 'wild';
  // Pay per way, for runs of 3, 4 and 5 reels from the left.
  const PAY = {
    dragon: [5, 15, 50], phoenix: [4, 12, 40], monk: [4, 12, 40], koi: [3, 9, 30],
    turtle: [2, 6, 20], bell: [2, 6, 20], ingot: [2, 6, 20], lantern: [2, 6, 20], scarab: [2, 6, 20], jade: [2, 6, 20],
    A: [1, 3, 10], K: [1, 3, 10], Q: [1, 3, 10], J: [1, 3, 10], ten: [1, 3, 10]
  };
  const SYMBOLS = Object.keys(PAY);
  const WILD_ODDS = 1 / 25; // chance a reel is a stacked wild

  function roll(random = Math.random) {
    const grid = [];
    for (let r = 0; r < REELS; r++) {
      if (random() < WILD_ODDS) { grid.push([WILD, WILD, WILD]); continue; }
      grid.push(Array.from({ length: ROWS }, () => SYMBOLS[Math.floor(random() * SYMBOLS.length)]));
    }
    return grid;
  }
  // How many cells of reel r can be symbol s (a wild reel counts as all rows).
  const count = (reel, s) => reel.reduce((n, c) => n + (c === s || c === WILD ? 1 : 0), 0);
  function score(grid) {
    const wins = [];
    for (const s of SYMBOLS) {
      const counts = grid.map(reel => count(reel, s));
      let len = 0, ways = 1;
      while (len < REELS && counts[len] > 0) { ways *= counts[len]; len++; }
      if (len < 3) continue;
      // A run must include at least one real symbol, so wilds alone never pay.
      if (!grid.slice(0, len).some(reel => reel.includes(s))) continue;
      const points = PAY[s][len - 3] * ways;
      wins.push({ symbol: s, len, ways, points });
    }
    const points = wins.reduce((t, w) => t + w.points, 0);
    return { points, wins };
  }
  // Cells that take part in a winning run, for highlighting: [reel, row] pairs.
  function winningCells(grid, wins) {
    const cells = new Set();
    for (const w of wins) for (let r = 0; r < w.len; r++) grid[r].forEach((c, row) => { if (c === w.symbol || c === WILD) cells.add(r + ':' + row); });
    return cells;
  }
  const api = { REELS, ROWS, WILD, PAY, SYMBOLS, roll, score, winningCells };
  if (typeof module !== 'undefined') module.exports = api; else root.FortuneWays = api;
})(this);
