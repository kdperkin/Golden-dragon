# Golden Dragon: rebuild prompt for ChatGPT (state as of 27 Dec 2026)

Paste everything in the block below into ChatGPT.

```
You are rebuilding "Golden Dragon", a FREE-PLAY browser fish-shooting arcade game (points only, no cash value, no purchases). Match this spec exactly. Source of truth: github.com/kdperkin/Golden-dragon (main). Live build: golden-dragon-server-production.up.railway.app (add ?demo to watch the feature loop).

=== CANVAS & STYLE ===
- 1280x720 logical table, 16:9, scales to screen; landscape (show "turn your phone sideways" in portrait).
- Setting: sunken Egyptian temple seen from above, deep PURPLE/violet stone floor with glowing cracks, gold Anubis statues at the top, ruins and coral on the edges, soft bubbles. Keep the purple palette.
- Art style: bright, glossy, cartoonish casino-arcade. Fish = glowing top-down creatures (gold/blue/violet/pink neon rims). Characters = cute cartoon (googly-eyed pharaoh mummy). No scary or realistic characters, no glowing-eyed villains.

=== HUD LAYOUT ===
- 4 corner player panels (top-left, top-right, bottom-left, bottom-right), one per cannon seat: coin icon + points, gem icon + cannon power, player name. Dark glass panel, light border, rounded.
- Top-left: red arrow banner with the room name (SUNKEN TEMPLE / AMETHYST DEPTHS / IMPERIAL RUINS). Under it: LOBBY button + round music button, then a MISSION box.
- Top-center: the cartoon pharaoh mummy mascot (arms out, cobra headdress, big googly eyes), gently bobbing, with a dark pill under him showing a gold diamond + "fish you caught" count.
- Left rail (round blue glossy buttons, stacked): i (switch room), big rectangular AUTO, lock-target crosshair, laser ⚡, freeze ❄, small ⚙ (lock-on setting).
- Right side: vertical jackpot-style ladder of 4 pointed pills: MAJOR (purple, best seat score), GRAND (gold, table total), MINOR (red, fish on table), MINI (blue, your score). Points only.
- Beside the player's own cannon: [−] gold "×N" power badge [+] [FIRE]; it follows whichever seat you're in online.
- Bottom center small text: "FREE PLAY • POINTS ONLY".

=== CANNONS & SHOOTING ===
- 4 cannons: two top (x 428 & 858, y 94, aiming down), two bottom (x 428 & 858, y 655, aiming up). Local player = bottom-left. Your cannon is blue, others purple.
- Tap/hold to fire toward the pointer. Shot speed 690 px/s, cooldown 0.21 s; laser mode cooldown 0.17 s (instant lightning beam to nearest fish near the aim point, damage power+1). Cannon recoil on fire. Power 1–10 = damage per shot.
- AUTO fires continuously; LOCK fixes on one fish with a green rotating crosshair reticle. FREEZE stops all fish 3 s (6 s shared cooldown online).

=== FISH ROSTER (name, size radius, HP, points) ===
Koi 23/2/20 · Azure ray 38/4/50 · Striped fish 26/3/30 · Silver shark 55/10/120 · Purple fish 34/4/50 · Golden shark 75/18/250 SPECIAL · Rose guardian (pink/purple shark) 63/14/180 SPECIAL · Jade turtle 39/7/80 · Dark armored shark 57/10/120 · Golden puffer 29/3/30 · Pink octopus 37/4/50 · Pink round fish 34/4/50 · Cyan school fish 20/3/30.
- Drawn width = size × 2.45 px; the golden shark is drawn 30% larger than that and has its own pink magic-circle aura. Each creature is a 16-frame 4×4 sprite loop (tail wave for fish, wing flap for ray, pulse for octopus, paddle for turtle), head-first in its travel direction, mirrored when swimming left.
- Table keeps 18 fish. A special (golden or rose, 50/50) enters every 12 s at 65% speed with a rotating pink halo. A school of 8 cyan fish in V formation every 13 s.
- Movement: enter from a side edge, speed 36–91 px/s, CURVING paths (smooth vertical sine sweep 16–50 px/s, bounce back inside y 120–610), tilt nose along the curve.

=== ON-TABLE WALKERS ===
- Animated cartoon pharaoh mummy (9-frame walk loop) walks the temple floor left↔right; black Egyptian cat walks right→left.
- Every 48 s: "MUMMY • RELIC AWAKENING" — mummy fades into the bottom-left cannon, which glows gold with a rotating rune ring ("RELIC CANNON") for 6 s, then he walks out again. Visual only.

=== SCORING & FEATURES (server-authoritative) ===
- Hit: small white flash. Kill: gold burst ring + "+points" floating up; spinning coins fly in an arc from the fish to the shooter's corner panel.
- SPECIAL VALUE PLAQUE: specials show a purple, gold-bordered value plaque under them; each hit adds 4% of base × damage; the killer gets the grown value.
- MUMMY BONUS (golden shark kill): full-screen purple vignette with rotating gold/pink rays, mascot bobbing, title "MUMMY BONUS", multiplier spins ×2/×3/×4/×5 then lands with a pop, then "+points" counts up. Payout = value × multiplier. 3.2 s. Other players see it with "another player hit the golden shark".
- MUMMY TREASURE (rose guardian kill): red diagonal ribbon slides across the screen with gold trim and text "MUMMY TREASURE", mascot above it, "×N" tag (×3–×8), count-up box under it. Payout = value × N. 3.4 s.
- LASER BEAM (azure ray kill): thick gold beams from the catcher's cannon to up to 7 nearest regular fish in that direction, one after another; each pops its number; tally near the shooter's panel: "LASER BEAM / WON ___" counting up. 2.2 s.
- BIG WIN: own catch ≥150 → huge gold "BIG WIN" with count-up under it, 2.3 s.
- COIN FLOOD: own catch ≥800 → screen rains spinning gold coins 2.6 s.
- MISSIONS (rotate): Catch Koi ×3 (120), Golden shark ×1 (600), Cyan school fish ×5 (200), Azure ray ×1 (300), Jade turtle ×2 (260), Rose guardian ×1 (500); 2-minute timer; complete → "CONGRATULATIONS!" popup; practice mode adds the reward.
- LOCK-ON SETTING popup (⚙): dark purple dialog, 7-column grid of every fish icon + name; tap to select (green glow); Clear / OK; lock then only targets the selected types (none selected = nearest).

=== SCREENS & FLOW ===
Splash (logo + gold ENTER) → Login (PRACTICE nickname, or CLOUD ACCOUNT email/password via Supabase) → Lobby (cards: locked High Roller door, Golden Dragon/Sunken Temple with the mummy + golden shark, Amethyst Depths, Imperial Ruins; profile bar with practice points) → Loading (big centered glowing logo, cat flying a plane over a rotating desert-palace world, progress bar) → Table.

=== ONLINE ===
Node server owns fish, hits, score, features; up to 4 players per room, 3 rooms; clients send only fire/power/freeze; ~10 Hz snapshots with interpolation. Same rules in local practice with 3 CPU seats.

=== DO NOT ===
No real money, purchase/deposit popups, redemption, or cash language. Do not copy other companies' characters, names or logos (no Buddha, Fortune Bag, phoenix/dragon from other games). Use only the project's own art.
```
