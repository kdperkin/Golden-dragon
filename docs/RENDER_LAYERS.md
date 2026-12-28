# Golden Dragon render layers (HTML5 + PixiJS + WebGL)

| Layer | What it draws | Where |
|---|---|---|
| 6 Player interface | panels, buttons, jackpot bars, popups | HTML HUD (`index.html`) |
| 5 Cannons & explosions | catch sparks, shockwaves, flashes (WebGL) · cannons, shots, laser, walkers, banners (2D canvas `#field` just above) | `pixi-layers.js` + `game.js` |
| 4 Animated fish & bosses | 16-frame atlases, depth shadow, colour glow, rotating magic ring on specials | `pixi-layers.js` |
| 3 Water & lighting | moving water warp, two caustic sheets, god rays, light motes, vignette, ice tint on freeze | `pixi-layers.js` |
| 2 Coral & scenery | coral edges of the temple art on their own swaying layer, rising bubbles | `pixi-layers.js` |
| 1 Ocean background | temple art, room tint, slow breathing | `pixi-layers.js` |

- PixiJS 8.24 is vendored at `vendor/pixi.min.js` (MIT, `vendor/PIXI_LICENSE.txt`); no build step.
- Quality steps down by itself on slow devices (drops the two full-screen water warps); if it is still slow it hands the table back to the classic 2D renderer. Force with `?quality=high`, `?quality=low` or `?classic`.
- Gameplay, multiplayer, accounts and the Unity port are untouched; the engine still owns every fish, shot and payout.
- New art drops straight into the layers: a separate coral/foreground PNG for layer 2, a background without coral for layer 1, and particle/coin sheets for layer 5 would each replace a procedural stand-in.
