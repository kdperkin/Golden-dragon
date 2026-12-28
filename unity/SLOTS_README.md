# Golden Dragon Slots — Unity 6 prototype

Seven original themed practice games in one collection: Golden Dragon Fortune, Pharaoh's Riches, Mummy's Curse, Rise of the Phoenix, Bastet's Treasure, Nile Serpent, Ocean of Gold.

Install the existing Assets/GoldenDragon folder into your Unity 6 project as described in unity/README.md. Run Golden Dragon > Set Up Everything, or Golden Dragon > 4. Build Slots Collection Scene to add only the slots scene. Open the generated GoldenDragonSlots scene, or launch from the existing fish-table start menu. Return to fish table is available when its scene is in Build Settings. Landscape layout scales to fit the viewport.

All seven themes use one 5-column, 3-row engine, three horizontal left-to-right matching rows, animated atlas symbols, a theme-specific palette, and a shared session-only practice score. Each spin is free. Three, four or five matching symbols from the left award 10, 25 or 60 points respectively, per row. No stake is deducted. No cash, deposits, redemption, accounts or transferable rewards. No network calls.

Existing Unity Resources/GoldenDragon supplies the temple and 4x4 animated atlases. Resources/GoldenDragonSlots contains copies of existing original/provisional repository artwork from assets/source/v11 (pharaoh, anubis, mummyking, silvermummy, bastet, falcon) and assets/source/toon/electric_blue_dragon.png (dragon). No external reference sheets or third-party player-hall files are imported. The repository's existing art audit describes provisional art; final rights and art clearance remain a release requirement.

Run Golden Dragon > Test Slots Practice Engine in Unity to check no-match, 3/4/5 matches, mask correctness and 1,000 random boards. Then open the generated scene, exercise all seven themes and test a WebGL or desktop build. This is a prototype using IMGUI and existing artwork, not a finished casino production UI. Unity compilation and scene/play testing are required.
