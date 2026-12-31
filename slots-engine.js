'use strict';
// Practice slots: free spins, session-only points. No stake, balance, account or redemption.
(function (root) {
  const COLS = 5, ROWS = 3, SYMBOLS = 6, PAY = { 3: 10, 4: 25, 5: 60 };
  const t = (id, name, accent, symbols, scene) => ({ id, name, accent, symbols, scene });
  // Art from the owner's developer handoff pack (slots-web/pack). The first two symbols of a game also stand over its cabinet.
  const ART = { dragon: ['Dragon', 'electric_blue_dragon'], serpent: ['Nile Serpent', 'serpent_royal'], royal: ['Royal Phoenix', 'phoenix_royal'], phoenix: ['Phoenix', 'phoenix'],
    monkGold: ['Gold Monk', 'monk_gold'], monkRed: ['Red Monk', 'monk_red'], buddha: ['Lucky Buddha', 'lucky_buddha'], lion: ['Guardian Lion', 'red_guardian'],
    mummy: ['Mummy', 'mummy'], cat: ['Temple Cat', 'cat'], goldShark: ['Gold Shark', 'golden_shark'], blueShark: ['Armored Shark', 'armored_blue_shark'],
    fortune: ['Fortune Fish', 'fortune_fish'], goldFish: ['Golden Fish', 'golden_fish'], koi: ['Koi', 'koi'], turtle: ['Turtle', 'turtle'], octopus: ['Octopus', 'octopus'],
    tDragon: ['Dragon', 'fortune-pack/dragon'], tPhoenix: ['Phoenix', 'fortune-pack/phoenix'], tMonk: ['Lucky Monk', 'fortune-pack/monk'], tKoi: ['Koi', 'fortune-pack/koi'], tLantern: ['Lantern', 'fortune-pack/lantern'], tIngot: ['Gold Ingot', 'fortune-pack/ingot'],
    ray: ['Manta Ray', 'ray'], cyan: ['Cyan Fish', 'cyan'], striped: ['Striped Fish', 'striped'], pink: ['Pink Fish', 'pink_fish'], puffer: ['Puffer', 'puffer'], clown: ['Clownfish', 'clownfish'] };
  const game = (id, name, accent, scene, ids) => t(id, name, accent, ids.split(' ').map(k => ART[k]), scene);
  const THEMES = [
    // Golden Dragon Fortune shows the red and gold tiles (owner, 2026-12-31); its two guardians stay above the cabinet.
    Object.assign(game('dragon', 'Golden Dragon Fortune', '#ffc242', 'temple_gold', 'tDragon tPhoenix tMonk tKoi tLantern tIngot'), { heroes: ['electric_blue_dragon', 'phoenix_royal'] }),
    game('monk', 'Lucky Monk', '#ff6b6b', 'temple_gold', 'monkGold monkRed buddha fortune goldFish koi'),
    game('mummy', "Mummy's Curse", '#b8e37a', 'temple_gold', 'mummy cat blueShark octopus ray cyan'),
    game('phoenix', 'Rise of the Phoenix', '#ff8a3b', 'temple_gold', 'royal phoenix lion goldShark clown striped'),
    game('lion', 'Guardian Lion', '#ff5aa5', 'temple_gold', 'lion buddha fortune goldFish pink puffer'),
    game('serpent', 'Nile Serpent', '#43e8b5', 'temple_underwater', 'serpent turtle ray cyan striped pink'),
    game('ocean', 'Ocean of Gold', '#59c4ff', 'temple_underwater', 'goldShark blueShark octopus turtle clown puffer')
  ];
  const artPath = key => 'slots-web/' + (key.includes('/') ? '' : 'pack/') + key + '.webp';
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
