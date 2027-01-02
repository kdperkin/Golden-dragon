'use strict';
// ============================================================
//  Music, button sounds, effects and the announcer for every Golden Dragon page (lobby, fish table, both slots).
//  Files are web copies of the CashWorld (Unity) sounds: tools/make-sounds.sh.
//  Starts on the player's first tap (phones do not allow sound before that) and remembers their choices.
//  It only follows what the games already show. It never decides or changes a result.
//    GDSound.play(name, {gain, rate})   one effect          GDSound.say(line, delay, important)   the announcer
//    GDSound.win(times, {boss})         by win / bet        GDSound.scene('lobby'|'table'|...)    picks the song
//  Owner's rules from Galaxy Raid: no lever click on shots, no metal clank on hits.
// ============================================================
(function (root) {
  const DIR = 'assets/audio/';
  const SONGS = [['12', 'Jade Lantern'], ['13', 'Dragon Market'], ['14', 'Moon Teahouse'], ['15', 'Golden Koi'], ['16', 'Jade Temple'], ['17', 'Red Envelope']];   // Chinese lo-fi hip hop, tools/compose_music.py
  // Songs rotate: every visit to Golden Dragon starts on the next song, and moving between the lobby, the table and the slots moves on one more.
  // loudness of each effect in the mix, and the shortest gap between two of the same (seconds)
  const FX = {
    click: [1, .04], lever: [.8, .2], reels: [.3, .3], stop: [.4, .05], coin: [.8, .12], pickup: [.5, .1], tray: [.5, .4], shower: [.7, 1],
    burst: [.5, .5], jingle: [.5, 2], bigwin: [.8, 1], shot: [.45, .12], laser: [.45, .16], freeze: [.45, 1], enter: [.5, .3],
  };
  const LINES = ['Welcome', 'Boss_Approaching', 'Big_Win', 'Mega_Win', 'Jackpot_Minor', 'Jackpot_Major', 'Jackpot_Grand', 'Jackpot_Mega', 'Great_Shot', 'Shoot_Again', 'Thats_Great', 'Nice_One'];       // the woman's voice: tools/make-voice.py
  const MUSIC = .2;                                   // music sits well behind the effects and the voice (owner, Dec 31): about -32 LUFS against -24 to -31 for shots, clicks and coins

  const store = (() => { try { return JSON.parse(localStorage.getItem('gdSound')) || {}; } catch { return {}; } })();
  const session = (() => { try { return JSON.parse(sessionStorage.getItem('gdSong')) || {}; } catch { return {}; } })();
  const visit = SONGS[session.song] ? session.song : ((store.last ?? -1) + 1) % SONGS.length;
  const st = { music: store.music !== false, fx: store.fx !== false, song: visit, picked: !!session.picked, scene: null, vol: { music: 1, effects: 1 } };
  const save = () => { try { localStorage.setItem('gdSound', JSON.stringify({ music: st.music, fx: st.fx, last: st.song })); } catch {} };
  const mark = () => { try { sessionStorage.setItem('gdSong', JSON.stringify({ song: st.song, at: tape ? tape.currentTime : 0, picked: st.picked, on: st.music && live })); } catch {} };

  let ac = null, fxBus, voiceBus, musicBus, tape = null, live = false, hold = 0, duckers = 0, speaking = null, speakFree = 0, first = null;
  const files = {}, buffers = {}, last = {}, ears = [];
  const tell = () => { root.GDSoundOff = !st.fx; ears.forEach(f => f(api)); };
  const now = () => performance.now() / 1000;

  // ---------- files ----------
  const path = n => DIR + (LINES.includes(n) ? 'voice/' : 'fx/') + n + '.mp3' + (LINES.includes(n) ? '?v=2' : '');
  function get(n) { return files[n] || (files[n] = fetch(path(n)).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(() => { delete files[n]; return null; })); }
  function buffer(n) {
    return buffers[n] || (buffers[n] = get(n).then(b => b && new Promise((y, no) => ac.decodeAudioData(b.slice(0), y, no))).then(b => { if (b) buffers[n].ready = b; else delete buffers[n]; return b; }).catch(() => { delete buffers[n]; return null; }));
  }

  // ---------- start ----------
  function wake() {
    if (document.hidden) return;
    if (!ac) {
      const K = root.AudioContext || root.webkitAudioContext; if (!K) return;
      ac = new K();
      const bus = v => { const g = ac.createGain(); g.gain.value = v; g.connect(ac.destination); return g; };
      fxBus = bus(st.vol.effects); voiceBus = bus(1); musicBus = bus(0);
      tape = new Audio(); tape.preload = 'none'; tape.onended = () => { song(st.song + 1); };
      ac.createMediaElementSource(tape).connect(musicBus);      // through the mixer, so iPhones can lower it too
      ac.onstatechange = begin;
    }
    if (ac.state !== 'running') ac.resume().then(begin, () => {});
    begin();
  }
  function begin() {
    if (!ac || ac.state !== 'running') return;
    if (!live) {
      live = true;
      Object.keys(FX).forEach(buffer);
      setTimeout(() => LINES.forEach(buffer), 1500);
      if (first && now() - first.t < .4) { const p = first; first = null; play(p.n, p.o); }
      let greeted = true; try { greeted = sessionStorage.getItem('gdHello'); sessionStorage.setItem('gdHello', '1'); } catch {}
      if (!greeted) say('Welcome', .9);
      tell();
    }
    if (st.music && tape.paused) roll();
  }

  // ---------- music ----------
  const level = () => !st.music ? 0 : MUSIC * st.vol.music * (duckers ? .12 : now() < hold ? .35 : 1);
  function mix(t) { if (musicBus) musicBus.gain.setTargetAtTime(level(), ac.currentTime, t || .15); }
  function roll(from) {
    if (!live || !st.music || document.hidden) return;
    const url = DIR + 'music/' + SONGS[st.song][0] + '.mp3';
    if (tape.getAttribute('src') !== url) {
      tape.src = url;
      const at = from != null ? from : session.song === st.song && session.at > 1 ? session.at : 0; session.at = 0;
      if (at) tape.addEventListener('loadedmetadata', () => { try { if (at < tape.duration - 5) tape.currentTime = at; } catch {} }, { once: true });
    }
    tape.play().then(() => mix(.6), () => {});
  }
  function song(i, by) { st.song = (i + SONGS.length) % SONGS.length; if (by) st.picked = true; if (tape) { tape.pause(); roll(0); } mark(); save(); tell(); }
  function scene(name) {
    if (st.scene === name) return; const first = st.scene === null; st.scene = name;
    if (first || st.picked) return;                           // the visit's song keeps playing; the player's own pick is kept
    song(st.song + 1);
  }
  function setMusic(on) { st.music = !!on; save(); if (on) { wake(); roll(); } else if (tape) { mix(.05); tape.pause(); } mark(); tell(); }
  function setFx(on) { st.fx = !!on; save(); if (on) wake(); else { hush(); if (speaking) try { speaking.stop(); } catch {} } tell(); }
  function duck(on) { duckers = Math.max(0, duckers + (on ? 1 : -1)); mix(.12); }

  // ---------- effects ----------
  function play(n, o = {}) {
    if (!st.fx || !FX[n]) return null;
    if (!live) { first = ac ? { n, o, t: now() } : null; return null; }      // the very first tap: played as soon as sound is allowed
    const t = now(); if (t - (last[n] ?? -9) < FX[n][1]) return null; last[n] = t;
    const hit = { stop() { hit.off = true; if (hit.g) { hit.g.gain.setTargetAtTime(0, ac.currentTime, .05); try { hit.s.stop(ac.currentTime + .3); } catch {} } } };
    const go = b => {
      if (!b || hit.off || !st.fx || now() - t > .35) return;      // too late to match the picture
      const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = !!o.loop; s.playbackRate.value = o.rate || 1;
      g.gain.value = FX[n][0] * (o.gain ?? 1); s.connect(g); g.connect(fxBus); s.start(ac.currentTime + (o.delay || 0)); hit.s = s; hit.g = g;
    };
    if (buffers[n]?.ready) go(buffers[n].ready); else buffer(n).then(go);
    return hit;
  }

  // ---------- announcer: one line at a time, music dips while she talks ----------
  function say(line, delay = 0, important = false) {
    if (!st.fx || !live || !important && now() < speakFree) return false;
    if (speaking) try { speaking.stop(); } catch {}
    speakFree = now() + delay + (important ? 3 : 5); const asked = now();
    buffer(line).then(b => {
      if (!b || !st.fx) return; const wait = Math.max(0, delay - (now() - asked)); if (now() - asked > delay + 1.5) return;
      const s = speaking = ac.createBufferSource(); s.buffer = b; s.connect(voiceBus); s.start(ac.currentTime + wait);
      setTimeout(() => { hold = now() + b.duration + .2; mix(.08); setTimeout(() => mix(.4), (b.duration + .25) * 1000); }, wait * 1000);
    });
    return true;
  }

  // ---------- praise for smaller wins: now and then, never for a win that only returns the bet or less ----------
  let praised = -99, turn = 0;
  function praise(lines) {
    if (now() - praised < 9) return;
    if (say(lines[turn % lines.length], .25)) { praised = now(); turn++; }
  }
  const SHOT = ['Great_Shot', 'Shoot_Again', 'Thats_Great'], REEL = ['Nice_One', 'Thats_Great'];

  // ---------- wins, by how many times the bet came back ----------
  function win(times, o = {}) {
    if (!(times > 0)) return;
    if (times < 1) play('coin', { gain: .5 });                  // less than the bet came back: no celebration
    else if (times < 10) { play(o.fish ? 'pickup' : 'coin'); if (times > 1) praise(o.fish ? SHOT : REEL); }
    else if (times < 25) { play('tray'); praise(o.fish ? SHOT : REEL); }
    else if (times < 60) { play('tray'); play('burst'); if (!o.fish) play('bigwin'); say('Big_Win', .35); }
    else { play('shower'); play('burst'); if (!o.fish) play('jingle'); say('Mega_Win', .35, true); }
  }
  function jackpot(tiers) { const t = ['mega', 'grand', 'major', 'minor'].find(x => tiers.includes(x)); if (t) { hush(); say('Jackpot_' + t[0].toUpperCase() + t.slice(1), .35, true); play('shower', { delay: .2, gain: .7 }); } }

  // ---------- reels ----------
  let reels = null, reelsEnd = 0;
  function spin() { hush(); reels = play('reels', { loop: true }); clearTimeout(reelsEnd); reelsEnd = setTimeout(hush, 6000); }
  function hush() { if (reels) reels.stop(); reels = null; clearTimeout(reelsEnd); }
  function stop(i, end) { play('stop', { rate: .92 + .05 * (i || 0) }); if (end) hush(); }

  // ---------- fish table: what the game engine reports. Returns true when a sound was played for it here. ----------
  function fish(kind, d = {}) {
    if (!live) return false;
    const g = d.owner !== undefined && d.owner !== 2 ? .3 : 1;
    if (kind === 'shot') return play('shot', { gain: g, rate: .96 + Math.random() * .08 }), true;
    if (kind === 'laser') return play('laser', { gain: g, rate: .97 + Math.random() * .06 }), true;
    if (kind === 'freeze') return play('freeze'), true;
    if (kind === 'reward') { if (!(root.CW && root.CW.active)) { play('pickup', { gain: g }); if (g === 1) praise(SHOT); } return true; }     // real-money catches: win(), with the paid amount
    return false;                                                                    // hits, arrivals: the game's own soft sounds
  }

  // ---------- every button ----------
  const words = e => ((e.getAttribute('aria-label') || '') + ' ' + (e.textContent || '')).trim().toLowerCase();
  function press(e) {
    if (e.closest('[data-quiet]')) return;
    const w = words(e), id = e.id || '';
    if (id === 'spin') play('lever');
    else if (/^(close|×)|^(back|cancel|ok)$|lobby|‹|^leave/.test(w)) play('click', { rate: .82 });
    else if (/raise|^\+$|betup/.test(w + id.toLowerCase())) play('click', { rate: 1.18 });
    else if (/lower|^−$|betdown/.test(w + id.toLowerCase())) play('click', { rate: .92 });
    else if (/i paid|^\$\d/.test(w)) play('pickup');
    else if (e.matches('[data-enter],.hall-room,[data-play]') || /^(golden slots|cleopatra|golden dynasty)|^sign in|play$/.test(w)) play('enter');
    else play('click');
  }
  document.addEventListener('click', ev => {
    if (!ev.isTrusted) return;                              // one press, one sound: buttons that press another button stay quiet
    const e = ev.target.closest && ev.target.closest('button,a[href],summary,label,select,[role=button],input[type=submit],input[type=button],input[type=checkbox],input[type=radio]');
    if (e && !e.disabled) press(e);
    // a link to another page: wait a moment so its click is heard before the page changes
    if (e && e.matches('a[href]') && !e.target?.startsWith?.('_') && !e.hasAttribute('download') && !/^(#|javascript:|mailto:|tel:)/i.test(e.getAttribute('href')) && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey && ev.button === 0 && st.fx && live)
      root.addEventListener('click', late => { if (late === ev && !ev.defaultPrevented) { ev.preventDefault(); mark(); setTimeout(() => { location.href = e.href; }, 160); } }, { once: true });
  }, true);

  ['pointerdown', 'mousedown', 'pointerup', 'touchend', 'keydown', 'click'].forEach(n => root.addEventListener(n, () => { if (!live || ac.state !== 'running') wake(); }, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) { mark(); hush(); tape.pause(); ac.suspend().catch(() => {}); } else ac.resume().then(() => { mix(.3); roll(); }, () => {});
  });
  root.addEventListener('pagehide', mark);

  const api = {
    play, say, win, jackpot, spin, stop, hush, fish, scene, duck, setMusic, setFx, wake,
    next: () => { if (!st.music) setMusic(true); song(st.song + 1, true); },
    volume: (k, v) => { if (k === 'music') { st.vol.music = v / .4; mix(); } if (k === 'effects') { st.vol.effects = v / .65; if (fxBus) fxBus.gain.value = st.vol.effects; } },
    onchange: f => { ears.push(f); f(api); },
    get music() { return st.music; }, get fx() { return st.fx; }, get songName() { return SONGS[st.song][1]; }, get live() { return live; },
    state: () => ({ live, song: st.song, scene: st.scene, playing: !!tape && !tape.paused, at: tape ? tape.currentTime : 0, level: musicBus ? musicBus.gain.value : 0, ready: Object.keys(buffers).filter(k => buffers[k].ready) }),
  };
  if (!SONGS[session.song]) save();
  root.GDSound = api; root.GDDuck = duck; root.GDSoundOff = !st.fx;
  Object.keys(FX).forEach(get);                             // fetched early, so the very first tap is heard
  // Music tries to start as soon as the page opens. Phones and most browsers refuse until the player's first touch;
  // then it starts on that touch. Desktop browsers that know the site often allow it right away.
  wake();

  // ---------- the music button: always on screen where the page has none of its own ----------
  function badge() {
    if (document.getElementById('slotMusic') || document.getElementById('gdMute')) return;
    const b = document.createElement('button');
    b.id = 'gdMute'; b.type = 'button';
    b.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 56px);right:calc(env(safe-area-inset-right,0px) + 10px);z-index:80;width:40px;height:40px;border-radius:50%;'
      + 'border:2px solid #ffd76a;background:radial-gradient(circle at 35% 30%,#5b2a8a,#1d0b38);color:#ffe9a8;display:grid;place-items:center;padding:0;cursor:pointer;'
      + 'box-shadow:0 0 10px #ffb84d88,inset 0 0 6px #0008;touch-action:manipulation;-webkit-tap-highlight-color:transparent';
    const wave = '<path d="M15 9.5a4 4 0 0 1 0 5M17.5 7a7.5 7.5 0 0 1 0 10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
    const off = '<path d="M15.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
    const draw = () => {
      const on = st.music && live;
      b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/>' + (on ? wave : off) + '</svg>';
      b.setAttribute('aria-label', on ? 'Mute music' : 'Play music'); b.title = on ? 'Mute music' : 'Play music';
      b.setAttribute('aria-pressed', on ? 'false' : 'true');
      b.style.animation = !live && st.music ? 'gdMutePulse 1.4s ease-in-out infinite' : 'none';
    };
    const css = document.createElement('style');
    css.textContent = '@keyframes gdMutePulse{0%,100%{transform:scale(1);box-shadow:0 0 10px #ffb84d88}50%{transform:scale(1.12);box-shadow:0 0 18px #ffd76a}}';
    document.head.append(css);
    b.addEventListener('click', () => { if (!live) { wake(); setMusic(true); } else setMusic(!st.music); draw(); });
    ears.push(draw); draw();
    document.body.append(b);
    // On the table it sits beside the History button; anywhere else, in the top right corner. It must never cover a jackpot.
    const place = () => {
      const h = document.getElementById('hudHistory'), r = h && h.getBoundingClientRect(), on = r && r.width > 0 && !root.GDFront?.active;
      if (!on) { b.style.left = b.style.top = ''; b.style.right = b.dataset.r; b.style.top = b.dataset.t; return; }
      const turned = document.documentElement.classList.contains('rotate');
      b.style.right = 'auto';
      b.style.left = (turned ? r.left + r.width / 2 - 20 : r.right + 8) + 'px'; b.style.top = (turned ? r.bottom + 8 : r.top + r.height / 2 - 20) + 'px';
    };
    b.dataset.r = b.style.right; b.dataset.t = b.style.top;
    place(); setInterval(place, 400); root.addEventListener('resize', place);
  }
  if (document.body) badge(); else document.addEventListener('DOMContentLoaded', badge);
})(window);
