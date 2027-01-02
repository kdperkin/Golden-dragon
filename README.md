# Golden Dragon V10 — Real-time multiplayer prototype

See [V10_MULTIPLAYER.md](V10_MULTIPLAYER.md) for current startup instructions, network architecture, testing and limitations. The previous V9 documentation follows for historical context.

# Golden Dragon V9 — Cloud account and room reservation integration

## Current status (December 26, 2026)
The dedicated Golden Dragon Supabase project is ACTIVE_HEALTHY and the browser configuration uses its public publishable key. The database schema in `database/setup.sql` has already been applied to that project; do not run it again there. No secret/service-role key is embedded. Use the local practice profile for offline play or choose Cloud in the login screen to register/sign in with email and password. Email verification follows the project authentication settings. Serve `index.html` with a web server (HTTPS for hosted use); `play.html` is a single-file alternative, but cloud access requires an internet connection and a browser context that permits the requests.

Cloud profiles and favorite rooms use RLS. The server allocates at most four unique reservation seats per room. A heartbeat renews a reservation every 30 seconds; inactive seats cease to count after 90 seconds and are removed when a new reservation is requested. Lobby and logout release reservations. Room counts are aggregate-only. A full room blocks entry and displays an error. Reservation numbers do not correspond to real remote cannon control yet. The fish simulation, cannon actions, scoring and opponents are local; scores and visits remain device-local practice data. This is non-redeemable free-play, not a cash-value product. No shared authoritative gameplay server, real-money balance, payment system or live public deployment is included.

## Verification
- Hosted SQL migration succeeded; live database tests using rolled-back synthetic users passed: seat capacity, reconnect, seat reuse, own-profile/presence isolation and aggregate counts. Anonymous access and direct seat insertion are blocked. No test accounts or rows remained. Supabase security advisor returned no lints at the time of testing.
- Node engine, animation, V4, V5 and mocked account tests passed. Desktop/mobile Chromium browser simulations passed with inline HTML and simulated local storage; cloud login UI is enabled. Actual email signup, email delivery and end-to-end live client authentication have not been tested. No Unity compilation or physical device testing.
- All reference-derived artwork is provisional; obtain appropriate distribution permission before release.

## Previous build notes (historical; V9 status above supersedes any V8 statements)
# Golden Dragon V5 — Audio, schooling & cinematic effects
Original free-play browser prototype, upgraded directly from V4. Four seats with three simulated opponents, points only. No real-money wagering, purchases or withdrawals.

## Run
Run `python3 tools/build_offline.py` and open the `play.html` it makes in a JavaScript-capable browser for the complete offline version. For development, serve the folder with `python -m http.server 8080` and open `index.html`. Tap AUDIO and Sound ON to hear effects; browser gesture restrictions mean audio defaults to off. Effects, ambience and music have independent volume controls. Import a licensed audio file and use Play / pause music. The imported file remains local to the browser session. No music is bundled.

## New in V5
- Procedurally synthesized non-musical sound effects: cannon shot, electrical attack, hit, coin/reward burst, special entrance, relic transformation, freeze and school entrance. Low-pass underwater ambience, separate volume controls, rate-limited events, and background-tab suspension. These are original prototype sound effects, not sampled recordings; audio quality has not been independently auditioned on physical devices.
- New cyan fish artwork variation with 16-frame swim atlas. Groups of eight move in a synchronized wedge formation, sharing speed and path oscillation; freeze pauses group motion. First school spawns after 4 seconds, then roughly every 13 seconds. 13 fish types, mummy and cat: 15 atlases / 240 animation poses.
- Mummy relic-cannon cinematic: walking, transition, temporary golden cannon overlay, return to walking. This is a visual-only interpretation; damage, score and shooting mechanics are unchanged by the transformation. Begins around 21 seconds of unfrozen table time and loops every 48 seconds. The prior character roster, table layout, laser, recoil and basic controls remain.
- New music import and playback support. Suggested non-AI track: Desert City by Kevin MacLeod, CC BY 4.0. Network download unavailable in this environment, so the track itself is not included. See MUSIC_CREDITS.md.

## Tests
`node test.js`, `node test-animation.js`, `node test-v4.js`, `node test-v5.js` all passed. `python tools/browser_test_v5.py` passed desktop (1280×720) and mobile landscape (844×390) Chromium simulations: all 33 images loaded; audio activation and muting, volume changes, local audio file play/pause (using a silent WAV fixture), school/relic rendering, power, laser, auto, lock, freeze, and room selection. See TEST_RESULTS.json. Screenshots are actual renderer captures in a controlled scenario, not normal random gameplay. No physical phone, Safari or Unity testing. `unity/` is the inherited V4 starter, not a V5 Unity port.

## Development
`engine.js` adds school behavior and audio hooks; `audio.js` handles audio; `cinematic.js` handles visual-only scenes; `animation.js` includes cyan atlas; `game.js` integrates the new features. `tools/build_offline.py` embeds scripts and image assets into `play.html`; rerun it after source changes. `tools/upgrade_v5.py` documents the one-time patch from V4 and is not intended to rerun on V5. Previous-generation build scripts and Unity starter are retained for reference. Final 3D character assets, original music, lobby, networking and deployment are pending.

## V6 — Entrance and lobby

Run `python3 tools/build_offline.py` and open the `play.html` it makes (standalone) or serve `index.html` and its sibling files on a static web server. The flow is Splash → Practice profile → Lobby → Asset loading → Existing V5 game. Return to lobby from the table or sign out from the lobby. No backend, real password, mobile number, or monetary balance is requested. Remember profile stores only the nickname locally when browser storage permits. The game is paused on entrance screens; room selection resets the existing practice table as in V5.

The splash uses the supplied square logo image; the login header uses a crop of the supplied rotated seasonal screenshot, with separately implemented controls. Confirm rights to supplied artwork before public distribution. The two later lobby/loading screenshots were not accessible in the file view; the lobby and loader are provisional designs based on the existing temple assets, not recreations of those unseen references. Three rooms are the existing practice table variants, not separate games. Music import and V5 audio behavior are unchanged.

Tests: `node test-v5.js`, `node --check shell.js`, and `python tools/browser_test_v6.py`. Desktop and mobile landscape inline standalone browser simulations passed the entrance, loading cancellation, practice room entry, cannon and freeze controls, return to lobby, and sign-out flow. Direct local HTTP navigation was blocked by the environment; localStorage was mocked in the inline browser harness. Actual storage persistence, fullscreen on physical devices, hosting, Unity compilation and authenticated accounts remain unverified. The test harness requires Playwright and Chromium.

## V7 — reference lobby and rotating world loader

The V6 splash, local practice login, gameplay engine, character assets, audio and controls are retained. The lobby now follows the supplied landscape reference: top practice score counters, left filter rail, locked decorative High Roller door, three selectable rooms of the same game, lower profile and navigation bar, favorites, help, score summary and sound menu. Favorites are session-only. No real accounts, jackpot, purchase, or cash features are implemented.

The loading scene uses layers derived from the supplied loading screenshot for local prototyping: sky, cutout airplane, original supplied logo and a circular panorama with three repeating segments. The world rotates continuously (24-second loop), and the airplane bobs in the foreground. Actual texture readiness is displayed; a minimum 3.4-second presentation lets the animation appear even when assets are cached. Cancel returns to the lobby. Reduced-motion preference disables animation. Screenshot-derived artwork is provisional; clear rights or replace with original art before public distribution. The exact source animation is not available, so its motion is an interpretation of the user's description.

Test: `node test-v5.js` and `python tools/browser_test_v7.py` (Chromium + Playwright). Both desktop and mobile landscape inline standalone browser simulations passed, including favorite filters, menu, changing rotation transform, loading cancel, game entry, gameplay controls and logout. Local storage mocked; no physical device or Unity Editor test. See TEST_RESULTS_V7.json.

## V8 — Practice profiles and optional cloud accounts

V8 retains the V7 gameplay, loading wheel, and lobby. Start in Practice mode, enter a nickname, and optionally remember it. Per-profile favorites, table visits and best completed/returned practice scores are stored in the browser. These are editable local records, not trusted accounts, credits, winnings or a leaderboard. On return to the lobby or switching rooms, the previous round's best score is recorded. Storage may not persist in file previews or private browsing; use a regular local web server.

### Cloud setup (not provisioned)
The connected CashWorld Casino Supabase project was inactive at development time. No remote project or database was modified. Use a dedicated active project; do not apply the schema to an unrelated business database. Review and run `database/setup.sql` once in the selected project's SQL editor. Enable email/password Auth and set confirmation and redirect settings appropriately. Copy only the project URL and publishable (or legacy anon) key to `account-config.js`; do not expose secret/service-role credentials. Host on HTTPS, rebuild the standalone file with `python tools/build_offline.py` if desired, then verify registration, email confirmation, sign-in, RLS isolation between two test accounts, and sign-out. Cloud sessions are memory-only; passwords are never stored by this application. Cloud profile names and favorite rooms persist remotely; practice best scores and visits stay local. Do not enter credentials into an untrusted build.

Cloud room presence is an optional heartbeat registry (30-second updates, 90-second active window), with aggregate counts only. The aggregate view deliberately exposes counts across users, not underlying rows; authenticated clients can access only their own profile/presence rows directly. Review this design and run database security advisors before production. No room capacity enforcement, seat assignment, authoritative combat or networked opponent synchronization yet. All gameplay is free-play, with simulated opponents and non-redeemable points. Real multiplayer and live deployment remain separate future work.

### V8 tests
`node test-accounts.js` tests local profile separation and a mocked cloud API (not a real Supabase instance). `node test.js`, `node test-animation.js`, `node test-v4.js`, `node test-v5.js` pass. `python tools/browser_test_v8.py` passes desktop/mobile simulated viewports using inline standalone HTML and mocked localStorage. SQL has not been applied or validated on a live database. Physical-device testing and Unity compilation are pending. Existing reference-derived artwork still requires rights clearance before public distribution.
