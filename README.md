# Golden Dragon — V10 development handoff

**Upload status: partial.** The complete tested V10 game (including browser UI, 15 animated characters, artwork, audio, and Unity starter files) exists in the `Golden_Dragon_V10.zip` handoff package. The full folder has not yet been transferred into this repository. Do not deploy this partial checkout as the finished game.

## Import the full build

Make the repository private before importing provisional screenshot-derived artwork. Extract the V10 ZIP, then copy the contents of its `Golden_Dragon_V10` folder into a local checkout of this repository (not as a nested folder). Commit the files to `main` and push. The package includes its own complete README and V10_MULTIPLAYER.md; they may replace this temporary handoff notice.

## Run the full build

Use Node.js 22 or newer. Run `npm test` and `npm start`, then open `http://localhost:8080`. The Dockerfile supports a single persistent Node process. Use HTTPS for cloud authentication. Keep Supabase service-role keys and other secrets out of source control. The supplied browser publishable key is public by design.

## Scope

Golden Dragon is a free-play fish-shooting prototype with non-redeemable points. The V10 server was locally tested with mocked authentication. Live account verification, remote-device multiplayer, deployment, Unity compilation and artwork rights clearance remain pending. No real-money features are included.
