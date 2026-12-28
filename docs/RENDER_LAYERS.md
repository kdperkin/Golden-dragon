# Golden Dragon render layers (HTML5 + PixiJS + WebGL)

| Layer | What it draws | Where |
|---|---|---|
| 6 Player interface | panels, buttons, jackpot bars, popups | HTML HUD (`index.html`) |
| 5 Cannons & explosions | cannons with seat rings and muzzle flash, glowing shots with trails, lightning laser, catch sparks, shockwaves, point lights and screen flash (all WebGL); only text pop-ups and banners stay on the 2D overlay `#field` | `pixi-layers.js` |
| 4 Animated fish & bosses | 16-frame atlases, depth shadow, colour glow, rotating magic ring on specials, walking mummy and cat, mesh-animated Phoenix + Lucky Monk jackpot | `pixi-layers.js` |
| 3 Water & lighting | moving water warp, two caustic sheets on the floor plus one falling on the creatures, roaming light pools, shimmering god rays, rippling surface light band, light motes, vignette, ice tint on freeze, lights from catches and the laser | `pixi-layers.js` |
| 2 Coral & scenery | coral edges of the temple art on their own swaying layer, rising bubbles | `pixi-layers.js` |
| 1 Ocean background | temple art, room tint, slow breathing | `pixi-layers.js` |

- PixiJS 8.24 is vendored at `vendor/pixi.min.js` (MIT, `vendor/PIXI_LICENSE.txt`); no build step.
- Quality steps down by itself on slow devices (drops the two full-screen water warps); if it is still slow it hands the table back to the classic 2D renderer. Force with `?quality=high`, `?quality=low` or `?classic`.
- Gameplay, multiplayer, accounts and the Unity port are untouched; the engine still owns every fish, shot and payout.
- New art drops straight into the layers: a separate coral/foreground PNG for layer 2, a background without coral for layer 1, and particle/coin sheets for layer 5 would each replace a procedural stand-in.

The table no longer needs Unity: layers 1-5 are WebGL (PixiJS); the Unity port remains an optional build.
