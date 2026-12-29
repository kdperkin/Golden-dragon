# Gameplay sequence reference
First clip: 0–4s armored sharks, striped fish, cyan schools, octopus and rings; 4–7s coin bursts and golden effects; 7–11s mummy, green cannon overlay, pink fish; 11–16s cat, teal shark, manta ray; 16–21.73s rose guardian, mummy, cat and electricity.
Second clip (approximate sampled observations):
| Seconds | Frames (1-based) | Visible events |
|---|---|---|
|0–6|1–180|Lasers, scores, coins|
|6–12|181–360|Target menu and special fish|
|12–21|361–630|Golden shark, striped fish, Buddha|
|21–27|631–810|Target indicators and event notice|
|27–33|811–990|Fortune Bag transition|
|33–51|991–1530|Cloud arena, Buddha, phoenix, blue dragon, explosions|
|51–57|1531–1710|Normal arena returns|
|57–66|1711–1980|Phoenix, electrical effects|
|66–75|1981–2250|Blue dragon and overlay|
|75–84|2251–2520|Golden creatures, phoenix, coins|
|84–90.6|2521–2718|Fortune Bag returns|
Implement visual event states (normal, entrance, event, exit, normal) with configurable durations. Preserve existing four-seat controls, auto fire, target selection, multiplayer contracts and practice-point rules. Do not infer original reward odds or hidden logic from visuals.
