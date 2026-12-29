# Golden Dragon render layers — L0 to L9 (HTML5 + PixiJS + WebGL)

Matches the owner's developer handoff (`docs/handoff/TECHNICAL_BRIEF.md`). Back to front:

| Layer | What it draws | Where |
|---|---|---|
| L0 Background | temple art, room tint, swaying coral edges, water warp | `pixi-layers.js` (`L0-background`) |
| L1 Ambient | bubbles, caustics, roaming light pools, god rays, surface light band, motes, vignette, **fortune event** (golden clouds, sunburst, gold wash) | `L1-ambient-water-light` |
| L2 Shadows, rings, auras | soft shadows, colour glows, pink magic rings on specials, electric dragon's blue aura | `L2-shadows-rings-auras` |
| L3 Regular fish & walkers | 16-frame atlases, walking mummy and cat, white hit flash, spin-and-shrink defeat | `L3-regular-fish-walkers` |
| L4 Legendary & bosses | specials, jackpot giants (serpent dragon, phoenix, electric blue dragon with lightning), red reclining monk + phoenix, gold waving monk (mesh-animated) | `L4-legendary-bosses` (+ a faint caustic pass on top) |
| L5 Cannons & overlays | cannons, seat rings, muzzle flash | `L5-cannons` |
| L6 Shots & lasers | glowing shots with trails, lightning laser | `L6-shots-lasers` |
| L7 Coins & explosions | 3D-style spinning coins flying to the catcher's seat, sparks, shockwaves, flames, point lights, screen flash | `L7-coins-explosions-particles` |
| L8 Scores & badges | "+120" pop-ups, value plaques, ornate ×N jackpot plaque, banners | 2D canvas `#field` above the WebGL canvas |
| L9 HUD | panels, buttons, jackpot bars, popups | HTML (`index.html`) |

- Fortune event states: normal → entrance → event → exit → normal, driven by any jackpot creature on the table; durations in `GDPixi.config` (`fortuneIn`, `fortuneOut`, seconds). Visual only — no change to spawns or payouts.
- Glow never changes hit areas (hit areas come from the engine).
- PixiJS 8.24 vendored at `vendor/pixi.min.js` (MIT). Auto quality, `?quality=high|low`, `?classic` fallback.
- Phones/tablets: `mobile.js` (auto-turn when upright, safe area, full screen, no zoom).

## Tap game (28 Dec 2026)
Every tap is one shot. Lightning is the default shot for every gun, top and bottom (the ⚡ button switches the player back to regular shots). Taps that land during the gun's reload are queued (up to 3) and fire the moment it is ready, so fast tapping never drops a shot.

## Cabinet HUD (28 Dec 2026)
The table sits inside a gold-on-red frame (81% of the screen); jackpot plaques on top, buttons at the sides, money-style numbers along the bottom.
- Numbers are **practice credits** with no cash value. Cost per shot = 10 × bet. Display only: payouts and shooting are unchanged; the balance refills to 10,000 if it runs out. The ledger lives in the browser (game.js `ledger`), not on the server.
- Jackpot plaques show the current value of each jackpot character (its live pot while on the table, otherwise its base reward).

### Demo points load (replaces the $ purchase pop-up)
Players start with 1,000 demo points and load more with +. Each shot uses 10 × bet; at zero, shooting stops until points are loaded. Catches add to the score only: nothing returns to the balance and nothing is redeemable. Kept in the browser; no payments and no Cash World connection.
