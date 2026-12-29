'use strict';
// Practice slots: free spins, session-only points. No stake, balance, account or redemption.
(function (root) {
  const COLS = 5, ROWS = 3, SYMBOLS = 6, PAY = { 3: 10, 4: 25, 5: 60 };
  const t = (id, name, accent, symbols) => ({ id, name, accent, symbols });
  // [label, art key]; ':' marks a 4x4 animation sheet. Same line-up as unity/SLOTS_README.md.
  const THEMES = [
    t('dragon', "Golden Dragon Fortune", '#ffc242', [['Dragon','characters/electric-blue-dragon'],['Serpent',':serpent'],['Gold Shark',':golden'],['Koi',':koi'],['Phoenix',':phoenix'],['Turtle',':turtle']]),
    t('pharaoh', "Pharaoh's Riches", '#faa63d', [['Pharaoh','characters/pharaoh'],['Anubis','characters/anubis'],['Monk',':monk'],['Gold Shark',':golden'],['Bastet','characters/bastet'],['Koi',':koi']]),
    t('mummy', "Mummy's Curse", '#b8e37a', [['Mummy King','characters/mummyking'],['Mummy',':mummy'],['Silver Mummy','characters/silvermummy'],['Anubis','characters/anubis'],['Cat',':cat'],['Dark Shark','symbols/dark']]),
    t('phoenix', "Rise of the Phoenix", '#ff7a3b', [['Phoenix',':phoenix'],['Falcon','characters/falcon'],['Gold Shark',':golden'],['Rose Guardian',':rose'],['Koi',':koi'],['Puffer','symbols/puffer']]),
    t('bastet', "Bastet's Treasure", '#e891ff', [['Bastet','characters/bastet'],['Cat',':cat'],['Pharaoh','characters/pharaoh'],['Monk',':monk'],['Rose Guardian',':rose'],['Koi',':koi']]),
    t('serpent', "Nile Serpent", '#43e8b5', [['Serpent',':serpent'],['Dragon','characters/electric-blue-dragon'],['Ray','symbols/ray'],['Turtle',':turtle'],['Cyan Fish','symbols/cyan'],['Purple Fish','symbols/purple']]),
    t('ocean', "Ocean of Gold", '#59c4ff', [['Gold Shark',':golden'],['Silver Shark','symbols/silver'],['Koi',':koi'],['Turtle',':turtle'],['Octopus',':octopus'],['Ray','symbols/ray']])
  ];
  const artPath = key => 'slots-web/asset-pack/' + (key[0] === ':' ? 'animations/' + key.slice(1) : key) + '.png';
  const roll = (random = Math.random) => Array.from({ length: COLS }, () => Array.from({ length: ROWS }, () => Math.floor(random() * SYMBOLS)));
  function score(board) {
    let points = 0; const matches = [];
    for (let row = 0; row < ROWS; row++) {
      let run = 1;
      while (run < COLS && board[run][row] === board[0][row]) run++;
      if (run < 3) continue;
      points += PAY[run];
      for (let col = 0; col < run; col++) matches.push([col, row]);
    }
    return { points, matches };
  }
  const api = { COLS, ROWS, SYMBOLS, PAY, THEMES, artPath, roll, score };
  if (typeof module !== 'undefined') module.exports = api; else root.GDSlots = api;
})(this);
