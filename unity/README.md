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

Controls: click or tap to fire, L laser, F freeze, Space auto-aim, R reset.

## Not yet ported
The online multiplayer client (the server in `server/` is unchanged), the login and lobby screens, the rotating loading screen, the audio engine (`audio.js` synthesizes sound in the browser), and the mummy-to-cat cinematic. Points are free play with no cash value.
