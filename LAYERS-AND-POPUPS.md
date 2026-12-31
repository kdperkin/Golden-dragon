# Golden Dragon | Table presentation review

December 30, 2026 · Technology · Golden Dragon shooting game · Review branch
Base commit 66182a26799d247b719124485d13b0ed24c18b67

## Layer order

| Depth | Contents |
| --- | --- |
| 0 | Temple, room tint and swaying coral |
| 1 | Water, bubbles, light pools, caustics and Fortune clouds |
| 2 | Creature shadows, rings and auras |
| 3 | Schools, regular fish, walking cat and mummy |
| 4 | Specials, then legendary dragons, phoenix and monks, then a subtle light pass |
| 5 | Cannons and recoil |
| 6 | Projectiles, beams and lightning |
| 7 | Impacts, sparks, coin trails, defeat animation and light flashes |
| 8 | Canvas foreground. Relic overlay, floating values, lock reticle, sweep, coin rain, then the priority reveal |
| 9 | DOM controls, account notices, menus and CashWorld jackpot surface |

Pixi builds the first eight layers in pixi-layers.js. The fallback in game.js uses the same actor order and foreground, with simpler water and lighting. The relic effect is a Canvas overlay in both. The late texture fallback uses a still when available and switches to the atlas as it loads. Neither the hit areas nor the actual swimming paths change.

## Popup inventory

| Trigger | Display | Lifetime |
| --- | --- | --- |
| Giant or monk enters | Upper arrival card, anonymous portrait, rotating crest, light sparks | 2.6 s |
| Giant or monk present | Fortune clouds and rays in Pixi | 1.5 s in and out |
| Local regular burst of at least 150 with no major feature | Cat springs above Big Win and amount | 2.3 s |
| Golden shark bonus or live Gold Ring Shark bonus | Bonus, multiplier and result | 3.2 s |
| Guardian treasure | Treasure, ribbon and total | 3.4 s |
| Dragon or phoenix catch | Color-coded legendary ribbon with the creature above the title | 3.4 s |
| Monk catch | Monk tableau, target pull where applicable, result and multiplier | 5.5 s |
| Azure ray sweep in practice | Beam chain and seat tally | 2.2 s |
| Qualifying local feature | Coin shower behind the result | 2.6 s |
| Practice mission completion | Congratulations panel | 2.6 s |
| Mummy transformation | Relic awakening and cannon label in practice | Character clock |
| CashWorld award | HUD amount and separate server jackpot celebration if present | CashWorld HUD |
| Other jackpot winner | Shared live notice | Balance stream |

Timed foreground reveals share one central slot. Local major results beat spectator major results. For equal ownership the most recent major result wins. Small notifications can expire behind the dominant reveal. Live amounts come from award events. Big Catch does not announce a progressive jackpot.

Other surfaces include the target picker, room selector, audio, purchase panel, lobby information, sign-in and connection notices. CashWorld adds the menu, all games, favorites, weekly winners, history, level and help. Availability varies by mode. No separate Fortune Bag game or new prize is enabled. The supplied timing sheet and reference frames informed the order of warning, character, burst and return.

## Shared backend and release boundaries

- cw-gate.js handles shared account access. cashworld.js sends the bet and shot ID to POST /api/dragon/shot. A positive result triggers game.award. The display layer never calls that endpoint.
- In kdperkin/cashworld-backend, cashworld 21/src/routes/dragon.js and routes/galaxy.js use galaxy/service.js and resolveGalaxyShot. The same player wallet and pacing rules span the two games. Dragon uses the galaxy:dragon: reference prefix. Changes to that shared service require regression checks in both games.
- cw-live.js listens to /api/balance/stream. cw-hud.js presents wallet and jackpot information. Review URL token handling and access-log redaction before release. No exposure was verified. The practice room server and multiplayer snapshots remain separate from cash settlement.
- This review did not exercise production payments, accounts, or network play. First pass preserved backend, player balances, odds, art files and sound.

## Checks and release decision

Passed node test-layers.js, node test-gameplay.js, node test-mascot.js and node test-purchase.js. Offline Canvas renders at 1280×720 and 1560×720 used simulated results. The harness used local V10 base art plus fetched V11 sprites, not a deployed build. The monk and serpent animation sheets could not be retrieved for local verification. No FPS claim.

Before merging, verify animated atlases, transparency, live WebGL performance, touch controls, concurrent multiplayer events, reconnects and HUD stacking in an isolated staging build. Test a zero result and a server jackpot with fixtures. Keep the three other games and shared backend unchanged. Revert the branch changes to restore the base renderer. No migration is necessary.

## Second effects pass

Stage L8 now samples the leading giant or monk each frame. The edge-light envelope comes in over 850 ms and falls away over 1350 ms at normal frame cadence. The delta is capped at 100 ms so tab switches do not cause sudden flashes. A maximum of 32 edge motes and 22 short shards accompany expanding elliptical rings. Electric arcs use the existing GDVisual lightning generator. The rings follow the actor ID and end when it leaves. Reduced motion suppresses the new arcs, motes, rings and scale overshoot. Older game animations still run.

The legendary and treasure results use a bounded silk ribbon with jeweled ends. The central label scales to the available width. No new game textures, network requests or wallet changes are needed.

QA covers both canvas widths, actor entry without a score, server-style award fixtures, recovery to neutral lighting, reduced motion and rendering stack balance. The standalone offline study uses seven scripted practice scenes and embedded artwork. The accompanying silent highlight reel shows four of the scenes. They omit the login, live HUD and payment flows. The Canvas harness passed controls and render checks. Live WebGL, physical device performance and multiplayer staging remain open.

## Third pass

The table uses artwork in place of creature names. Practice jackpots and personal live jackpot results use monk_gold_big.png with a wrist pivot, glints, notes and coins. The shared stream's other-player notification stays separate. The live jackpot frame keeps its original total, dismissal and five-second timeout. Live payout rules remain server-side.

Practice HP rounds to 65% of the previous value, minimum one. Live mode retains its original health values and adds a limited aim assist when not locked. It does not change the paid catch probability. Both rendering paths fan coins out before collection. See MUSIC_CREDITS.md for playback controls. Test gameplay, layers, music and jackpots with fixtures before any deployment. Verify audio performance and overlay sizing on actual devices.

## Consolidation and boss consistency

The six legendary targets (serpent, phoenix, electric dragon, toad and both monks) use one presentation profile for anonymous arrival art, glow color and confirmed-catch portrait. The toad no longer selects phoenix art. Practice target plaques show point values without an invented multiplier; actual awarded multipliers remain on result cards. The standard monk jackpot celebration remains, with the relevant giant's portrait alongside it. Both render paths retain the shared foreground, coin burst and visual stack. The unique fire, lightning and monk effects remain in place. No reward, wallet or paid catch probability change is introduced by this consistency pass.

Slots and Fortune Ways include cabinet palettes, opt-in original MP3 playback and confirmed result effects. The local server passed static file and audio range checks. The local test copy lacks serpent and monk animation sheets and the Fortune auto artwork; the latter is present on GitHub. Full device and staging verification is still required before production release.

## Combined pass: pop, side jackpots, real numbers

- A defeated character swells, flashes and pops, then coins fly to the player. The number of coins follows the win in bets and the character's size (pixi-layers.js spawnCoins, up to 48), with the 3D coin burst on top.
- The four pots moved from the top strip to both sides (jackpot-rail.js). With pots off the sides show the real top win today and this week's top wins. With nothing real to show, nothing is drawn.
- Result cards for server catches show the true multiplier: what the shot paid divided by the bet.
- Characters worth 12x or more, and the one being shot, show what they pay at the current bet.
- Health bars follow the wide table. test-cw-hud.js and test-coin-burst.js now run with npm test.

## Swimming, jackpot scene and beatable characters

- swim.js steers and bends every character on the CashWorld table: bodies follow the curve of the path, tails, wings, flippers and tentacles move, and each casts its own moving shadow. Three depths pass over and under each other. Shared practice rooms keep the server's straight paths.
- Face-down characters are the majority and come in from every side.
- jackpot-scene.js plays when the server reports a jackpot for this player: clouds, lucky monk, dragons, a counter that ends on the paid amount, then the banner. Used by the fish table and both slots.
- Health bars are gone. The server decides every catch. A shot refused for a limit (PLAYER_LIMIT, PAYOUTS_FULL) is not charged and stops Auto.

## Fire phoenix and 3D bosses

- The rainbow fire phoenix tows the lucky monk's koi on two burning gold ropes. Wings sweep from swept back to curled forward (swim.js wing), with two fire glows and embers. The Golden phoenix uses the same wings and fire.
- vendor/boss3d.js (source tools/boss3d-src.mjs) draws Meshy models as animated 3D bosses. To add one: node tools/make-boss-models.mjs in.glb assets/models/<name>.glb, then add the character's name to assets/models/index.json. File names are in BOSSES in the source. A boss that is not listed keeps the flat art.

- The phoenix and monk fly level as one piece: only the wings, the fire and the koi's tail move. On the CashWorld table the moving water light is drawn under the bosses, so it no longer ripples over them.

## Reef fish

- Six face-down fish from the owner's art: mandarin, yellow tang, Picasso trigger, Moorish idol, orange striped fish and octopus (assets/sprites/reef_*.png, LOOKS in swim.js). They are extra looks for characters the server already knows, so values and catch odds are those characters': mandarin, trigger, idol and octopus 5x, tang 3x, striped 2x.
- The striped fish and octopus come from a small GIF. Larger originals would look sharper.
- Lit in WebGL: each has a depth map (tools/make-fish-depth.py, reef_*_n.png) so the body is round, shines wet, picks up rippling sunlight and lets light through the fins. Front fins row. A device that can't run the shader shows the plain picture.
- They are the main fish: about 7 in 10 of the regular swimmers. The moving water light is drawn under all fish on the CashWorld table.

## Fish behind the scenery

- assets/temple-floor.png (tools/make-scenery-mask.py) outlines the statues, fire bowls, pillars, corals and rocks. On the CashWorld table the regular fish, walkers, shadows and water light sit in one group (L.behind) that only shows outside those shapes, so they pass behind the scenery.
- Most face-down fish get a path that takes them behind something (HIDE in swim.js). About 45% of the nearest fish (f.near) and all bosses stay in front.
- Change the background and the outline must be made again.

- The temple cat walks on 32 real poses (tools/make-cat-walk.py): each paw plants and moves back with the ground, and she travels 71 px a second to match her stride, so her feet do not slide.
- Taps: a shot goes to the character under the finger by its drawn, bent shape (GDPixi.touch), not by the distance to its centre.

## Gods, jackpots and events (owner's GIFs, 2026-12-31)
- Art: `assets/source/jackpots/*.gif` -> `tools/make-jackpot-stars.py` -> `assets/jackpots/*.png` (24 smooth frames each). Then run `tools/make-webp.py`.
- Bosses in play (`GODS` in swim.js): Anubis carries the server's Nile serpent price and odds, the Sun Falcon the Golden phoenix's, Cleopatra the Golden lucky monk's. One at a time, centre stage, 17 s, then 9 s off.
- Scenery fish (`SCENERY`, `f.decor`): worth nothing, dim, no price. `canTarget` in cashworld.js keeps every paid shot off them. Never remove that check: a player must not pay for a shot that cannot win.
- Jackpots (jackpot-scene.js): Scarab minor, Sun God major, Anubis grand, Cleopatra mega. Ways in, moves, letterings and backdrops are mixed at random. Amounts are always what the server paid.
- Event pop-ups (`GDEvents`): boss arrives, school arrives, triple catch, boss caught or a catch worth 15 bets or more.
- Music: `tools/make-jackpot-music.py`, original, timed to the scene (hits from 1.5 s every .75 s, slam at 5.25 s). Plays unless the player switched sound off.
- Impact flash: fires when the shot lands (`f.struck`), in the character's own outline; bosses burn longer and shudder.
- Lettering: Cinzel Decorative, SIL Open Font License (`assets/fonts`).
