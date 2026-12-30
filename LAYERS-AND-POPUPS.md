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
| Giant or monk enters | Upper arrival card, name, portrait, rotating crest, light sparks | 2.6 s |
| Giant or monk present | Fortune clouds and rays in Pixi | 1.5 s in and out |
| Local regular burst of at least 150 with no major feature | Cat springs above Big Win and amount | 2.3 s |
| Golden shark bonus or live Gold Ring Shark bonus | Mummy Bonus, multiplier and result | 3.2 s |
| Guardian treasure | Mummy Treasure, ribbon and total | 3.4 s |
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
- This review did not exercise production payments, accounts, or network play. No changes to backend, player balances, odds, art files or sound.

## Checks and release decision

Passed node test-layers.js, node test-gameplay.js, node test-mascot.js and node test-purchase.js. Offline Canvas renders at 1280×720 and 1560×720 used simulated results. The harness used local V10 base art plus fetched V11 sprites, not a deployed build. The monk and serpent animation sheets could not be retrieved for local verification. No FPS claim.

Before merging, verify animated atlases, transparency, live WebGL performance, touch controls, concurrent multiplayer events, reconnects and HUD stacking in an isolated staging build. Test a zero result and a server jackpot with fixtures. Keep the three other games and shared backend unchanged. Revert the branch changes to restore the base renderer. No migration is necessary.
