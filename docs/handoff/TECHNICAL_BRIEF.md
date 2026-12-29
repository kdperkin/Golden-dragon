# Golden Dragon — technical production brief
## Evidence and limitations
Original clip: 652 frames, 30 FPS, 21.73 seconds. Second clip: 2718 frames, 30 FPS, 90.6 seconds; gameplay crop 512x288 according to prior analysis. Contact sheets and earlier roster audit included. Prior observations are sampled, not a new annotation of every frame. Names are descriptive. Video cannot establish original engine, model formats, exact depth or hidden mechanics. Nile serpent and guardian lion are expanded original concepts, not confirmed footage characters. Archived V10 play.html line 60 uses canvas.getContext('2d'); this establishes Canvas 2D for that file only, not the current deployed build. WebGL is a renderer, not a file format. All format and layer assignments below are proposed implementation choices.
## Visual direction
Glossy arcade cartoon, expressive eyes, readable silhouettes, gold and jewel colors, controlled neon rim light. Match the distinct reference poses: dorsal sharks/rays/turtles, side-profile small fish, oblique mummy/cat, elevated side monk on fish. Cat footage largely shows upright stationary pose; walking is an optional original animation. Red monk reclines, gold monk waves. Do not force all assets into one perspective. Separate body art from effects and UI. Existing generated art is provisional; inspect alpha, clipping, pose and neighboring pixels before use.
## Render stack (back to front)
- L0: Temple or volcanic background
- L1: Ambient bubbles, lava, water
- L2: Under-body shadows, magic rings and auras
- L3: Regular fish and swimming characters
- L4: Legendary characters and bosses
- L5: Cannons and special overlays
- L6: Lasers, lightning and shooting effects
- L7: Coins, explosions and foreground particles
- L8: Floating scores and multiplier badges
- L9: HUD, menus and player information
Use stable sorting within layers; allow explicit event overrides. Split aura into rear and front passes where needed. Use logical coordinates, consistent pivots and separate hitboxes; glow must not enlarge hitboxes. Keep HUD in screen space, score badges anchored to characters but upright. Use additive blending for glow, normal alpha for bodies; test on dark and bright backgrounds.
## Character chart
See character_manifest.csv for all 24 production entries, components, camera and recommended formats. PNG atlas = PNG + JSON frame rectangles and pivots; Spine = skeleton JSON/binary + atlas + textures; GLB = mesh, materials, skeleton and animation clips; FBX for Unity authoring interchange. No existing rig is certified by this package.
## Animation targets
Small fish: swim/hit/disappear, 12–16 fps. Sharks: swim/turn/hit/defeat, 24 fps. Turtle: paddle/turn/defeat, 16–24 fps. Octopus: tentacle swim, 24 fps. Mummy: walk/idle/react/defeat, 24–30 fps. Cat: idle/walk/react, 24–30 fps. Phoenix: fly/flap/entrance, 30 fps. Dragon: swim/coil/roar/entrance, 30 fps. Monk: ride/laugh/wave/recline, 30 fps. Target render 60 fps where practical; time-based animation, not frame-dependent movement. For sprite loops use consistent cell sizes, anchor and scale, 16 frames row-major for initial cycles; validate seam and alpha.
## Effects
Pink rings: rotating transparent textures; green aura: additive shader; gold glow: emissive/bloom; phoenix fire: animated texture and particles; dragon electricity: animated shader or mesh; lasers: dynamic beam; coins: pooled particles; multipliers: anchored UI; bubbles: sprite particles; lava: animated background; fortune clouds: overlay; hit flash: material tint; defeat: animation and particles.
## Architecture
Prefer hybrid 2.5D for browser: sprites for ordinary fish, skeletal animation for flexible creatures, selective 3D for bosses only if supported and performant. Planning split 60% sprites, 25% skeletal, 15% 3D, not measured. PixiJS for WebGL sprites, Three.js for optional mesh rendering, Unity for existing Unity builds, Blender/Meshy for mesh authoring, Spine for 2D rigs. Avoid adding a second renderer without a demonstrated need. Railway backend and Vercel hosting are existing workflow preferences, not deployment authorization. Suggested folders: characters/regular_fish/{sprites,atlases}, characters/legendary/{models,textures,animations}, effects/{auras,lightning,fire,particles}, environments/{egyptian_temple,volcanic_arena,fortune_event}, cannons, ui, audio, manifests.
