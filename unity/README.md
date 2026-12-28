# Golden Dragon for Unity

This folder holds the Unity version of Golden Dragon. Copy `Assets/GoldenDragon` into a Unity 6 project that uses URP and the new Input System. It was compiled with 0 errors in Unity 6000.5.1f1 (`/Users/hpg/My project`).

## Set up
1. Copy `Assets/GoldenDragon` into the project's `Assets` folder and wait for it to compile.
2. Choose **Golden Dragon → Set Up Everything** from the menu bar. This applies the texture settings (no scaling, no compression, no mipmaps) and saves `Assets/GoldenDragon/Scenes/GoldenDragon.unity` as the first build scene.
3. Open that scene and press Play.

## What is included
- `Scripts/GDEngine.cs`: a line-by-line C# port of `engine.js`. It has the same 13 fish types, HP and points, 18-fish table, specials every 12 s, cyan schools every 13 s, 4 cannons, shot and laser cooldowns, freeze and scoring. It has no Unity dependency.
- `Scripts/GDGame.cs`: the playable table, with the temple background, the four cannons, animated fish, shots, laser beams, hit and reward effects, the walking cat and mummy, and a score display. You fire from seat 3 (bottom left), and the other seats fire automatically, as in `game.js`.
- `Scripts/GoldenDragonSpriteAnimator.cs`: plays all 15 atlases (Cyan was added). Sprites are cached per creature.
- `Editor/GoldenDragonSetup.cs`: the menu commands above.
- `Resources/GoldenDragon`: the 15 animation atlases, both cannons and `temple.png` (converted from `assets/temple.webp`, unchanged otherwise).

- `Scripts/Online/`: online play.
  - `GDOnlineClient.cs` is a C# port of `multiplayer.js`. It joins a room, polls the V10 server about 10 times a second, sends fire, power and freeze, smooths fish motion between snapshots, rejoins every 25 seconds, reconnects when the connection drops, and leaves the table.
  - `GDSupabaseAuth` signs in with email and password against the Golden Dragon Supabase project, using the same calls as `accounts.js` and the public publishable key only. It refreshes the token before it expires.
  - `GDUnityTransport.cs` sends the requests with UnityWebRequest.
  - `GDJson.cs` reads and writes the server's JSON.

## Play online
1. Start the V10 server from the repo root with `npm start`. It listens on `http://localhost:8080`.
2. In Unity, press Play and fill in **Game server**, **Email**, **Password** and **Room** on the start screen, then choose **Sign in and join**. Up to four accounts share a table. The server owns the fish, hits, cannons and score, and the client sends only aim, power and freeze.
3. To play from other devices, host the server over HTTPS (for example one Railway service) and enter that address. Release builds only allow HTTPS. **Golden Dragon → 3. Allow HTTP Test Server in Development** allows `http://` in the Editor and in development builds.

The password is never saved. The server address and email are remembered on the device. A WebGL build must be served from the same address as the game server, because the server sends no CORS headers.

Controls: click or tap to fire, ↑/↓ power, L laser, F freeze, Esc leave or menu. In local practice only: Space auto-aim, R reset.

## Tests
`tools/unity-client-test` runs the C# online client (the same files Unity uses) against the real V10 server, with the same mocked accounts as `npm test` and a stand-in for Supabase sign-in. Requires Mono:

```
cd tools/unity-client-test
node mock-server.js 8099 &
S=../../unity/Assets/GoldenDragon/Scripts
mcs -out:client.exe -r:System.Net.Http.dll ClientTest.cs $S/Online/GDJson.cs $S/Online/GDOnlineClient.cs $S/GDEngine.cs
mono client.exe
```

It checks 18 things: bad tokens are rejected; seats differ; both players see the same table; shots, power and freeze reach the server; the score is server-owned; leaving frees the seat; sign-in, wrong passwords, token refresh, and refusing secret keys.

## Not yet ported
The full browser login and lobby screens (Unity has a simple start screen with sign-in and room choice), the rotating loading screen, the audio engine (`audio.js` synthesizes sound in the browser), and the mummy-to-cat cinematic. Points are free play with no cash value.
