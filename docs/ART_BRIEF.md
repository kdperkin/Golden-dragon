# Golden Dragon: art and audio brief

> **Update (V11, 27 Dec 2026):** the owner's top-down reference art now replaces 11 fish: golden, silver, rose (purple shark), dark, ray, turtle, striped, cyan, octopus, koi and purple. The cut-outs are in `assets/source/v11/`, and `tools/build_v11_atlases.py` rebuilds the sheets. Still on the old art: puffer, pink round fish, mummy walk and cat walk. The owner's character sheet is in the game: three bosses (Anubis guardian 400, Cat goddess 400, Golden falcon 500; the first arrives at 20 s, then one every 24 s). The owner removed the two mummy bosses; their cut-outs stay in `assets/source/v11/`, and the pharaoh appears above the relic cannon. The golden shark is drawn 30% larger than in V10, as the owner asked.

This brief lists every image and sound needed to replace Golden Dragon's provisional art and fill its gaps. You can give it to an artist or use it with an image generator. The art needs to be original or properly licensed, because some current art was made from screenshots and cannot be used for a public launch.

**Theme:** a sunken Egyptian temple underwater. It uses deep purple and teal water, gold and lapis trim, glowing hieroglyphs, and soft caustic light. The style is a bright, polished casino arcade look, close to the current table art.

**Game:** a free-play fish table. Players aim cannons at fish swimming across a 1280×720 table. Points have no cash value.

> **Cartoon direction (27 Dec 2026, later):** the owner removed every glowing-eye character (Anubis, Cat goddess, Golden falcon, the glowing pharaoh) and wants a cartoon style. A googly-eyed cartoon pharaoh mummy supplied by the owner (`assets/sprites/mascot_mummy.png`; the first painted-eyes version is kept as `assets/source/v11/mascot_mummy_googly_v1.png`) sits at the top centre with the player's catch count. The walking mummy is the owner's animated cartoon mummy GIF (`assets/source/v11/mascot_mummy_anim.gif`, also animated at the top and on the lobby card); the cat is still V10 art. The loading-screen logo is larger and centred.
>
> **Owner decisions (27 Dec 2026, art drops still coming):** keep the top-down glowing fish. Only the two mummy bosses were removed; the walking mummy stays. The cartoon pharaoh with two green jet cannons (`_reference_cartoon_sheet_a.png`) will become the Relic Cannon look. Its cartoon sheets are saved in `assets/source/v11/` and will be built in after the owner says go.

> **Gameplay feel (27 Dec 2026, from the owner's reference video):** curving swim paths; special fish show a value plaque that grows with every hit and is paid on the kill; the golden shark triggers a MUMMY BONUS multiplier (x2-x5, server-side); coins fly from each kill to the shooter's corner panel; BIG WIN banner for the player's catches of 150+; green rotating lock reticle. Second reference video: laser beam (catching the azure ray sweeps up to 7 regular fish, with number pop-ups and a LASER BEAM · WON tally), MUMMY TREASURE ribbon banner (rose guardian pays its value x3-x8), coin flood on catches of 800+, Lock-on Setting popup (choose fish types to lock), missions (catch N of a fish before the timer; practice reward), and a demo loop (open the game with `?demo`). Character art, names and branding from the videos are not used, and the real-money purchase popup was left out (free play).

---

## 1. Delivery rules (all character art)

- **Format:** PNG with a transparent background. No drop shadows baked into the transparent area.
- **Facing:** every swimmer and walker faces **right**. The game mirrors them for left-moving fish.
- **Animation sheets:** 16 frames in a **4×4 grid**, read left to right, top to bottom. Every cell is the same size, and the character is centred in each cell at the same scale. The cycle must loop smoothly, so frame 16 flows back into frame 1.
- **Size:** match the cell size in the table below, or deliver exactly 2× larger and I'll scale it down. Don't crop each frame to the character.
- **Still image:** also deliver one clean still frame for each character (the size in the "Still" column). The game uses it as a backup and for menus.
- **Names:** use the file names below exactly. They replace the current files one for one.

## 2. Characters

Display width is how wide the character appears on the 1280×720 table. Speed is how many full animation cycles play per second.

| # | File name | Character | Cell size (px) | Sheet size (px) | Still (px) | Shown at | Speed | Points | Priority |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `koi.png` | Small golden koi | 181×124 | 724×496 | 133×76 | ~56 px | 2.7 | 20 | Replace |
| 2 | `striped.png` | Blue and yellow striped fish | 151×112 | 604×448 | 107×68 | ~64 px | 3.3 | 30 | Replace |
| 3 | `cyan.png` | Small cyan school fish, swims in groups of 8 | 151×112 | 604×448 | 107×68 | ~49 px | 3.4 | 30 | **Needs own art** (currently a recolor) |
| 4 | `purple.png` | Slender purple fish | 126×77 | 504×308 | 96×47 | ~83 px | 3.0 | 50 | Replace |
| 5 | `ray.png` | Glowing azure manta ray | 290×227 | 1160×908 | 202×139 | ~93 px | 1.65 | 50 | Replace |
| 6 | `puffer.png` | Golden pufferfish | 379×330 | 1516×1320 | 237×188 | ~71 px | 2.1 | 30 | Replace |
| 7 | `octopus.png` | Pink octopus | 365×325 | 1460×1300 | 225×185 | ~91 px | 1.4 | 50 | **Needs proper art** (rough drawing now) |
| 8 | `pink_round.png` | Round pink fish | 348×277 | 1392×1108 | 228×157 | ~83 px | 1.8 | 50 | **Needs proper art** (rough drawing now) |
| 9 | `turtle.png` | Jade sea turtle | 327×209 | 1308×836 | 245×127 | ~96 px | 1.05 | 80 | Replace |
| 10 | `silver.png` | Silver armored shark | 374×200 | 1496×800 | 296×122 | ~135 px | 1.45 | 120 | Replace |
| 11 | `dark.png` | Dark teal armored shark | 392×218 | 1568×872 | 296×122 | ~140 px | 1.3 | 120 | **Needs own art** (currently a recolor) |
| 12 | `rose.png` | Rose guardian, a large pink glowing shark (special) | 446×271 | 1784×1084 | 387×188 | ~154 px | 1.35 | 180 | Replace |
| 13 | `golden.png` | Golden armored shark (special, rarest) | 432×237 | 1728×948 | 471×201 | ~184 px | 1.12 | 250 | Replace |
| 14 | `mummy.png` | Walking mummy, side view, bandaged with glowing eyes | 320×292 | 1280×1168 | 342×242 | ~142 px | 1.05 | — | **Needs proper walk** |
| 15 | `cat.png` | Black Egyptian cat with gold collar, four-legged walk | 320×240 | 1280×960 | 231×226 | ~145 px | 1.35 | — | **Needs proper walk** |

**Notes**
- Specials (12 and 13) get a rotating pink halo from the game, so leave it out of the art.
- The mummy and cat walk along the temple floor rather than swim. They need a side-view walk cycle with feet that land cleanly.
- Sheets go in `assets/animations/` and stills in `assets/sprites/`.

## 3. New characters (not in the game yet)

| File name | What it is | Size (px) |
|---|---|---|
| `pharaoh_cannon.png` | The green-glowing mummy or pharaoh face that appears at the upper cannon during the "Relic Awakening" scene. Front view, with a green aura. One still plus an optional 16-frame glow loop. | Still 300×300; sheet cells 300×300 |
| `high_roller_*` | Art for the locked High Roller room if it becomes a real table: a background (same size as the temple) and 2–3 new special fish (sheet rules as above). | See sections 2 and 4 |

## 4. Backgrounds and screens

| File name | Used for | Size (px) | Status |
|---|---|---|---|
| `temple.webp` | Main table background, viewed top-down into the temple floor, with Anubis statues by the top cannons and coral and ruins around the edges. Keep the centre open for fish. | 1672×941 (16:9) | Replace |
| `login-header.jpg` | Banner above the login form, with the logo and characters. A seasonal version is optional. | 1536×490 | **Must replace** (from a screenshot) |
| `loading-sky.webp` | Loading screen sky (stars, galaxy, sun) | 889×312 or larger, same shape | **Must replace** (from a screenshot) |
| `loading-world.webp` | Round mini-world that rotates on the loading screen (palace, palms, characters). Transparent around the circle, and it must look right when spun. | 1600×1600, transparent PNG or WebP | **Must replace** (from a screenshot) |
| `loading-plane.png` | Character flying a small plane, shown bobbing while loading | 219×184 or 2×, transparent | **Must replace** (from a screenshot) |
| `lobby-door.webp` | Locked High Roller door card in the lobby | 298×442 | Replace |
| `logo.jpg`, `splash.jpg`, `loading-logo.png` | The Golden Dragon logo | 225×225 now. Please deliver 1024×1024 (PNG, plus one with a transparent background) | Confirm you own it |

## 5. Cannons

| File name | Size (px) | Notes |
|---|---|---|
| `cannon.png` | 122×154, transparent | Other players' cannon. Barrel points **up** and the pivot is about 41% from the bottom. |
| `cannon_blue.png` | 122×154, transparent | Your own cannon, same shape with a blue glow. |

## 6. Audio

| Item | Format | Notes |
|---|---|---|
| Background music, 1–3 loops | MP3 or OGG, 2–4 minutes, loops cleanly | Egyptian or underwater feel. The project's suggestion is "Desert City" by Kevin MacLeod (incompetech.com, CC BY 4.0, credit required). Any track you hold rights to works. |
| Optional sound effects | WAV or MP3, short | Cannon shot, laser, hit, big catch, special entrance, freeze, school arrives. The game makes these sounds itself now, so real recordings are optional. |

## 7. How to send it

Send the files in this chat, or put them in a folder on your Mac and connect it. I'll swap them in, rebuild the offline `play.html`, run all the tests, push to GitHub and Railway, and send screenshots. Exact sizes help, but they aren't required. I can resize anything that has the same shape.

## Giant crossing creatures: ChatGPT image prompts (27 Dec 2026)

**Golden Phoenix**
```
Create an ORIGINAL cartoon game sprite: a giant GOLDEN PHOENIX for a top-down fish-table arcade game set in a purple sunken Egyptian temple. View: straight top-down, bird flying to the RIGHT, wings fully spread. Style: bright glossy casino-arcade cartoon, gold and orange feathers with flame-tipped edges, turquoise and lapis Egyptian jewel accents on the chest and wing joints, a small cobra-crown crest, friendly determined eyes (not scary), soft warm glow rim. One creature only, centered, no text, no background: TRANSPARENT PNG, 2048x2048, wingspan filling about 90% of the width. Do not copy any existing game's phoenix.
```

**Nile Serpent Dragon**
```
Create an ORIGINAL cartoon game sprite: a giant long NILE SERPENT DRAGON for a top-down fish-table arcade game set in a purple sunken Egyptian temple. View: straight top-down, head on the RIGHT, long body curving in a gentle S to the left, small fins, no legs or tiny legs. Style: bright glossy casino-arcade cartoon, jade-green and teal scales with gold bands and hieroglyph-style patterns, a gold pharaoh headdress on the head, turquoise gem on the forehead, playful confident eyes, soft green glow rim. One creature only, no text, no background: TRANSPARENT PNG, 3072x1024 (wide), body filling about 95% of the width. Do not copy any existing game's dragon.
```

**Optional animation sheet**
```
Using the same creature exactly, make a 4x4 sprite sheet of 16 frames of a smooth looping flying/swimming cycle, read left-to-right, top-to-bottom, same size and position in every cell, TRANSPARENT background, facing right, top-down view.
```

## Update — 27 Dec 2026: giant crossing targets added
- **Nile serpent dragon** (owner still, `assets/source/v11/serpent.png`): travelling body wave, slow crossing every 80 s (first at 30 s), 50 hits, 500 base value that grows as it's hit, caught = ×5/×6/×8/×10 with a green "SERPENT DRAGON" banner and coin flood.
- **Golden phoenix** (owner still, `assets/source/v11/phoenix.png`): wing-flap motion, alternates with the dragon (first at 70 s), 40 hits, 400 base value, orange "GOLDEN PHOENIX" banner.
- A red "GIANT APPROACHING" warning shows when either enters. Both appear in the Lock-on Setting grid and in the `?demo` loop.
- The messy 3×3 dragon sheet was not used (clean stills animate better).

## Update — 28 Dec 2026: toon pack, JACKPOT banners, Lucky monk, chrome buttons
- **Toon pack** (`assets/source/toon/`) now drives every table creature. Mapping: koi, ray, striped, cyan, turtle, octopus (purple), golden shark as before; armored blue shark = "Blue shark"; fortune fish = "Fortune fish"; golden fish = "Golden fish"; pink puffer = "Pink puffer"; pink fish = "Pink fish"; red guardian = "Red guardian"; cat walker = toon cat. The top-down V11 art is kept in `assets/source/v11/topdown_backup/`. Not used: clownfish, electric blue dragon, the pack's phoenix and mummy (the owner's serpent dragon, phoenix and walking mummy GIF stay).
- **Giant banners and warnings** now say **JACKPOT** (the warning reads "INCOMING / JACKPOT").
- **Lucky monk** (pack's laughing monk): arrives at 50 s, then every 45 s; 30 hits, 300 base value that grows; when caught he fills the screen with gold rays, pulls in up to 10 fish, and pays value ×2–×5 plus their points, with a "LUCKY MONK" title and count-up plaque.
- **Buttons/theme**: chrome-outlined panels, glossy round blue buttons with white rings, gem-ended jackpot bars, red-and-gold ×N bet plaque — all drawn in CSS, no button pack needed.
- **Glowing top-down creatures back on the table** (owner, 28 Dec 2026), next to the toon pack, each with a neon halo (`assets/source/v11/g_*.png`, built from `topdown_backup/`): Gold ring shark (special, pink magic ring, mummy bonus), Silver glow shark, Violet shark, Abyss shark, Glow ray, Glow turtle, Glow angelfish, Glow octopus, Ember koi, Violet fish, and the Glow school fish (schools alternate with the toon cyan school).
- **Sizes** (28 Dec 2026): every creature resized to match the owner's reference video (small fish ~60 px, angelfish ~140, rays ~200, sharks ~225, golden/gold ring shark ~350, monk ~420, phoenix ~480, serpent dragon ~680 on the 1280-wide table); hit areas scale with them. play.html now embeds images as WebP (27 MB). Asset prompts: docs/UNITY_ASSET_PROMPTS.md.
- **Serpent dragon enlarged** (28 Dec 2026): ~1000 px long on the 1280 table (most of the screen, like the video), enters fully off-screen.
- **Lucky Monk jackpot** (28 Dec 2026): owner's monk-riding-golden-carp art (`assets/source/v11/monk_carp_original.png`, mirrored to face right). In the WebGL renderer he is a 26×26 warped mesh: tail sweep, fin flap, body ripple, rider bounce and lean, waving hand, gold sparkle trail. He crosses like the other jackpots (~520 px, enters off-screen, "INCOMING / JACKPOT" warning), and his catch scene is titled JACKPOT. Classic renderer and Unity use a 16-frame sheet of the same art.
- **Phoenix + Lucky Monk jackpot** (28 Dec 2026): owner's reclining monk on the red koi (`monk_koi_original.png`) and the phoenix cut from the owner's pair image (`phoenix_jp_original.png`) cross together as one jackpot target; the phoenix flies ahead (2.3× size in front) and either creature can be hit. WebGL: phoenix is a flapping 28×28 mesh with an additive fire-halo copy, a turning 12-ray sunburst, blazing aura, double rotating fire rings and a flame/ember trail; the koi monk breathes, his cloth flutters, the koi's tail and fins swim. Ornate gold "×N" plaque (N = jackpot value at ×1 bet). Classic renderer and Unity use one combined sheet centred on the koi.
