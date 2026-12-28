# Golden Dragon V10 — shared free-play tables

V10 extends V9. The start, login, lobby, rotating loader, 15-character sprite roster, sound controls and local practice game remain. No real money, payments, cash prizes or redemption features are included.

## Run the game

1. Extract the ZIP to a folder. Install Node.js 22 or later.
2. In that folder, run `npm start` (no npm dependencies to install).
3. Open `http://localhost:8080` on the host computer. Select Local for offline practice, or Cloud to sign in using the configured Golden Dragon Supabase project. Email confirmation may be required for newly registered accounts.
4. To play from multiple devices, serve the same Node process over HTTPS (for example a single-instance Railway service). On a trusted local network, a second device may use the host's LAN address and port 8080 for a development test. Do not use plaintext HTTP for actual account credentials over an untrusted network.
5. Choose the same room on each signed-in device. Up to four accounts share one table. Local practice remains separate and includes simulated opponents. `play.html` is the self-contained offline practice build; online mode requires the Node server.

The project is already configured with the public Supabase URL and publishable key from V9. Server env overrides: `PORT`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`. If changing Supabase projects, update `account-config.js` too. The existing V9 schema must be installed in that project; do not rerun `database/setup.sql` on the existing project (already applied). Never expose a service-role key. No external npm dependencies. The Dockerfile is included for single-instance hosting; the health route is `/api/health`.

## Network model

- Node owns the fish engine, all collision detection, score, cannon positions, power, projectile/effect lifetimes and shared freeze cooldown. Clients send bounded aim/fire, power delta and freeze intents; they cannot submit a score or select a different player's cannon.
- 30 Hz simulation (elapsed time capped at 50 ms per tick), snapshots approximately every 100 ms plus network time. Client interpolates fish motion and the shared cinematic clock. This is HTTP polling, not WebSockets; it prioritizes a simple deployable prototype. All online players see the same fish roster, animations and server events, with natural network latency.
- Auth tokens are verified with Supabase Auth when joining or refreshing. The existing database RPC claims one of four seats, and only aggregate counts/own reservation are exposed by RLS. Opaque server sessions are held in browser memory and renewed roughly every 25 seconds. Actions are checked against a 35-second authorization lease. A returning account can recover its seat and in-memory score if it reconnects before expiration. A seat can expire after 90 seconds from the last authenticated reservation. Explicit leave attempts to release it immediately. Closing the tab may leave a seat reserved until expiry.
- Room state is in server memory; restarts erase current game state and scores. Scores are non-redeemable and not persisted as a server-authoritative leaderboard. Local bests are device-only; cloud favorites and profile are stored by V9 Supabase policies.
- Deploy a single game-server instance, not serverless functions or multiple replicas. Scaling requires a shared room coordinator, persistent state strategy and load tests. Direct calls to the existing Supabase reservation RPC can still affect room availability. Production release should restrict reservation access to trusted infrastructure, add per-IP/account join limits, session revocation, stronger abuse controls, monitoring and HTTPS. Do not consider this a production-ready gambling or payment backend.
- One active game session per account; a second login replaces the old session. Simultaneous tabs on one account are not supported. An interrupted command may be dropped on reconnect rather than replayed.

## Tests

`npm test` executes the four-client HTTP server test against a mocked Supabase gateway plus existing engine, animation and account checks. `python tools/browser_test_v10.py` requires Playwright and Chromium, runs two browser viewports with requests relayed to the actual local game server, and mocks account authentication. Test reports are included. These are not live email-auth or public deployment tests. Supabase project health was separately verified as active. No database migrations were made in V10.

## Outstanding

Public server deployment, genuine two-account cloud login and physical-device test, network load testing, Unity compilation, final production artwork/licensing and background music import. The provided artwork is provisional and must be cleared before public distribution.
