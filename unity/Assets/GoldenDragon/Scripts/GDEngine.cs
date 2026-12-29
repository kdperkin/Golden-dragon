// C# port of engine.js (Golden Dragon V10). Same rules, same pixel coordinate space
// (1280 x 720, origin top-left, y down). No UnityEngine dependency, so it can be unit tested.
using System;
using System.Collections.Generic;

namespace GoldenDragon {
    public sealed class FishType {
        public readonly string Name, Key;
        public readonly float Size;
        public readonly int Hp, Points;
        public readonly bool Special, Boss, Giant, Monk, Phoenix;
        public FishType(string name, string key, float size, int hp, int points, bool special = false, bool boss = false, bool giant = false, bool monk = false, bool phoenix = false) {
            Name = name; Key = key; Size = size; Hp = hp; Points = points; Special = special || boss || giant || monk; Boss = boss; Giant = giant; Monk = monk; Phoenix = phoenix;
        }
    }

    public sealed class Fish {
        public int Id, TypeIndex, School;
        public FishType Type;
        public float X, Y, Dir, Speed, Phase, Health, Age, SchoolBaseY, SchoolPhase, Vy, VyAmp, VyFreq;
        public int Pot;
        public float Size => Type.Size;
        public bool Special => Type.Special;
    }

    public sealed class Shot { public float X, Y, Vx, Vy, Life, Damage; public int Owner; }

    public sealed class Effect {
        public string Kind; // "hit", "burst", "beam", "bonus", "treasure", "giant", "sweep"
        public string Name;   // feature effects: the creature caught
        public float X, Y, Ex, Ey, Life, Max;
        public int Owner, Points, TargetId, Mult;
        public List<Effect> Targets;   // laser beam sweep: each fish hit (X, Y, Points)
    }

    public sealed class Cannon { public float X, Y, Angle; public int Power = 1; public float Last = -10f; }

    public sealed class GDEngine {
        public const float W = 1280f, H = 720f;

        // Order matches engine.js; the Key is the animation atlas name used by game.js.
        public static readonly FishType[] Types = {
            new FishType("Koi", "koi", 25, 2, 20),
            new FishType("Azure ray", "ray", 60, 4, 50),
            new FishType("Striped fish", "striped", 57, 3, 30),
            new FishType("Blue shark", "silver", 92, 10, 120),
            new FishType("Golden fish", "purple", 41, 4, 50),
            new FishType("Golden shark", "golden", 110, 18, 250, true),
            new FishType("Red guardian", "rose", 86, 14, 180, true),
            new FishType("Jade turtle", "turtle", 53, 7, 80),
            new FishType("Fortune fish", "dark", 61, 10, 120),
            new FishType("Pink puffer", "puffer", 41, 3, 30),
            new FishType("Purple octopus", "octopus", 50, 4, 50),
            new FishType("Pink fish", "pink_round", 41, 4, 50),
            new FishType("Cyan school fish", "cyan", 22, 3, 30),
            new FishType("Nile serpent dragon", "serpent", 194, 50, 500, true, false, true),
            new FishType("Golden phoenix", "phoenix", 115, 40, 400, true, false, true),
            new FishType("Lucky monk", "monk", 185, 30, 300, true, false, false, true, true),
            // Glowing top-down creatures, back beside the toon pack (28 Dec 2026).
            new FishType("Gold ring shark", "g_golden", 110, 18, 250, true),
            new FishType("Silver glow shark", "g_silver", 83, 10, 120),
            new FishType("Violet shark", "g_rose", 87, 12, 150),
            new FishType("Abyss shark", "g_dark", 83, 10, 120),
            new FishType("Glow ray", "g_ray", 56, 4, 50),
            new FishType("Glow turtle", "g_turtle", 49, 7, 80),
            new FishType("Glow angelfish", "g_striped", 52, 3, 30),
            new FishType("Glow octopus", "g_octopus", 46, 4, 50),
            new FishType("Ember koi", "g_koi", 23, 2, 20),
            new FishType("Violet fish", "g_purple", 37, 4, 50),
            new FishType("Glow school fish", "g_cyan", 20, 3, 30),
            new FishType("Golden lucky monk", "monk_gold", 185, 30, 300, true, false, false, true),
            new FishType("Electric blue dragon", "edragon", 163, 45, 450, true, false, true),
            new FishType("Clownfish", "clownfish", 29, 2, 20),
        };
        public static readonly int[] Bosses = { };   // owner removed the glowing bosses (cartoon direction)
        static readonly int[] Regular = { 0, 1, 2, 3, 4, 7, 8, 9, 10, 11, 17, 18, 19, 20, 21, 22, 23, 24, 25, 29 };
        public static readonly int[] Specials = { 5, 6, 16 };
        public static readonly int[] BonusMults = { 2, 3, 4, 5 };
        public static readonly int[] TreasureMults = { 3, 4, 5, 6, 8 };
        public static readonly int[] GiantMults = { 5, 6, 8, 10 };
        public static readonly int[] Giants = { 13, 14, 28 };
        public static readonly int[] MonkMults = { 2, 3, 4, 5 };
        public const int Monk = 15, GoldMonk = 27, MonkPull = 10;
        public const int SweepMax = 7;

        /// Finds a fish type by its display name (the server sends names in snapshots).
        public static bool TryType(string name, out int index) {
            for (int i = 0; i < Types.Length; i++) if (Types[i].Name == name) { index = i; return true; }
            index = -1; return false;
        }

        readonly Func<float> random;
        public int Room;
        public float Time, FreezeUntil;
        int next, schoolSerial;
        float specialAt, schoolAt, bossAt, giantAt, monkAt; int monkSerial; int giantSerial;
        public readonly List<Fish> FishList = new List<Fish>();
        public readonly List<Shot> Shots = new List<Shot>();
        public readonly List<Effect> Effects = new List<Effect>();
        public int[] Score = new int[4];
        public Cannon[] Cannons;

        /// kind ("shot","laser","impact","reward","entrance","school","freeze"), owner seat, special
        public event Action<string, int, bool> OnEvent;

        public GDEngine(Func<float> random = null) {
            var r = new Random();
            this.random = random ?? (() => (float)r.NextDouble());
            Reset(0);
        }

        public void Reset(int room = 0) {
            Room = room; Time = 0; next = 0; specialAt = 9; bossAt = 20; giantAt = 30; giantSerial = 0; monkAt = 50; monkSerial = 0; schoolAt = 4; schoolSerial = 0;
            FishList.Clear(); Shots.Clear(); Effects.Clear(); FreezeUntil = 0; Score = new int[4];
            const float down = (float)(Math.PI / 2), up = -(float)(Math.PI / 2);
            Cannons = new[] {
                new Cannon { X = 428, Y = 94, Angle = down }, new Cannon { X = 858, Y = 94, Angle = down },
                new Cannon { X = 428, Y = 655, Angle = up }, new Cannon { X = 858, Y = 655, Angle = up },
            };
            for (int i = 0; i < 18; i++) Spawn(Regular[i % Regular.Length], 100 + i * 62);
        }

        void Emit(string kind, int owner = -1, bool special = false) { OnEvent?.Invoke(kind, owner, special); }

        public Fish Spawn(int type, float? x = null) {
            var t = Types[type];
            float dir = random() < .5f ? 1 : -1;
            var f = new Fish {
                Id = ++next, TypeIndex = type, Type = t, Dir = dir,
                X = x ?? (dir == 1 ? -t.Size * (t.Monk ? 4.2f : t.Giant ? 2.8f : 2f) : W + t.Size * (t.Monk ? 4.2f : t.Giant ? 2.8f : 2f)),
                Y = 145 + random() * 420,
                Speed = (36 + random() * 55) * (t.Special ? .65f : 1f) * (t.Boss ? .8f : 1f) * (t.Giant ? .75f : 1f) * (t.Monk ? .9f : 1f),
                Phase = random() * 6.28f, Health = t.Hp, Age = 0,
            };
            // Curving path, derived from the phase like engine.js (no extra random draws).
            f.VyAmp = 16 + (f.Phase * 9.7f) % 34; f.VyFreq = .28f + (f.Phase * 3.1f) % .42f;
            if (t.Special) f.Pot = t.Points;
            if (t.Giant || t.Monk) f.VyAmp *= .5f;
            FishList.Add(f);
            return f;
        }

        public int SpawnSchool() {
            float dir = random() < .5f ? 1 : -1, y = 210 + random() * 280, speed = 75 + random() * 25;
            int id = ++schoolSerial; float phase = random() * 6.28f;
            int[,] offsets = { { 0, 0 }, { -35, -25 }, { -35, 25 }, { -70, -46 }, { -70, 0 }, { -70, 46 }, { -105, -22 }, { -105, 22 } };
            for (int i = 0; i < offsets.GetLength(0); i++) {
                var f = Spawn(id % 2 == 1 ? 12 : 26, dir == 1 ? -30 : W + 30);
                f.X += offsets[i, 0] * dir; f.Y = y + offsets[i, 1]; f.Dir = dir; f.Speed = speed; f.Phase = phase;
                f.School = id; f.SchoolBaseY = y + offsets[i, 1]; f.SchoolPhase = phase;
            }
            Emit("school");
            return id;
        }

        static float Dist(float ax, float ay, float bx, float by) { float dx = ax - bx, dy = ay - by; return (float)Math.Sqrt(dx * dx + dy * dy); }

        public Fish Nearest(float x, float y) {
            Fish best = null; float bd = float.MaxValue;
            foreach (var f in FishList) { float d = Dist(f.X, f.Y, x, y); if (d < bd) { bd = d; best = f; } }
            return best;
        }

        public bool Fire(int i, float x, float y, bool laser = false) {
            var c = Cannons[i];
            if (Time - c.Last < (laser ? .17f : .21f)) return false;
            c.Last = Time;
            Emit(laser ? "laser" : "shot", i);
            c.Angle = (float)Math.Atan2(y - c.Y, x - c.X);
            float dx = (float)Math.Cos(c.Angle), dy = (float)Math.Sin(c.Angle);
            if (laser) {
                var target = Nearest(x, y);
                float ex = target != null ? target.X : x, ey = target != null ? target.Y : y;
                Effects.Add(new Effect { Kind = "beam", Owner = i, TargetId = target?.Id ?? 0, X = c.X + dx * 46, Y = c.Y + dy * 46, Ex = ex, Ey = ey, Life = .18f, Max = .18f });
                if (target != null && Dist(target.X, target.Y, x, y) < 100) Hit(target, i, c.Power + 1);
            } else {
                Shots.Add(new Shot { X = c.X + dx * 46, Y = c.Y + dy * 46, Vx = dx * 690, Vy = dy * 690, Owner = i, Damage = c.Power, Life = 2 });
            }
            return true;
        }

        public void Hit(Fish f, int i, float damage) {
            if (!FishList.Contains(f)) return;
            f.Health -= damage;
            if (f.Special && f.Health > 0) f.Pot = (int)Math.Round((f.Pot > 0 ? f.Pot : f.Type.Points) + f.Type.Points * .04f * damage);
            Emit("impact", i);
            Effects.Add(new Effect { Kind = "hit", X = f.X, Y = f.Y, Life = .25f, Max = .25f });
            if (f.Health <= 0) {
                FishList.Remove(f);
                int pts = f.Special ? (f.Pot > 0 ? f.Pot : f.Type.Points) : f.Type.Points, mult = 1;
                string feature = null;
                if (f.Type.Name == "Golden shark" || f.Type.Name == "Gold ring shark") { mult = BonusMults[Math.Min(BonusMults.Length - 1, (int)Math.Floor(random() * BonusMults.Length))]; feature = "bonus"; }
                else if (f.Type.Name == "Red guardian") { mult = TreasureMults[Math.Min(TreasureMults.Length - 1, (int)Math.Floor(random() * TreasureMults.Length))]; feature = "treasure"; }
                else if (f.Type.Monk) { mult = MonkMults[Math.Min(MonkMults.Length - 1, (int)Math.Floor(random() * MonkMults.Length))]; feature = "monk"; }
                else if (f.Type.Giant) { mult = GiantMults[Math.Min(GiantMults.Length - 1, (int)Math.Floor(random() * GiantMults.Length))]; feature = "giant"; }
                pts *= mult;
                Score[i] += pts;
                Emit("reward", i, f.Special);
                Effects.Add(new Effect { Kind = "burst", X = f.X, Y = f.Y, Life = .85f, Max = .85f, Points = pts, Owner = i });
                if (feature != null && feature != "monk") { Emit(feature, i, true); float life = feature == "bonus" ? 3.2f : 3.4f; Effects.Add(new Effect { Kind = feature, X = f.X, Y = f.Y, Life = life, Max = life, Points = pts, Mult = mult, Owner = i, Name = f.Type.Name }); }
                if (f.Type.Name == "Azure ray") Sweep(i, f);
                if (f.Type.Monk) MonkPullIn(i, f, pts, mult);
            }
        }

        // Lucky monk (same as engine.js): pulls in the nearest regular fish and pays them to the catcher.
        void MonkPullIn(int i, Fish monk, int pts, int mult) {
            var pulled = FishList.FindAll(f => !f.Special && !f.Type.Boss);
            pulled.Sort((a, b) => Dist(a.X, a.Y, monk.X, monk.Y).CompareTo(Dist(b.X, b.Y, monk.X, monk.Y)));
            if (pulled.Count > MonkPull) pulled.RemoveRange(MonkPull, pulled.Count - MonkPull);
            int total = pts; var targets = new List<Effect>();
            foreach (var f in pulled) { FishList.Remove(f); Score[i] += f.Type.Points; total += f.Type.Points; targets.Add(new Effect { X = f.X, Y = f.Y, Points = f.Type.Points, Name = f.Type.Name }); Emit("reward", i, false); }
            Emit("monk", i, true);
            Effects.Add(new Effect { Kind = "monk", Name = monk.Type.Name, Owner = i, X = monk.X, Y = monk.Y, Targets = targets, Mult = mult, Points = total, Life = 5.5f, Max = 5.5f });
        }

        // Laser beam (same as engine.js): the ray's catcher takes out the nearest line of regular fish.
        void Sweep(int i, Fish ray) {
            var c = Cannons[i];
            float dx = ray.X - c.X, dy = ray.Y - c.Y, len = Math.Max(1e-3f, (float)Math.Sqrt(dx * dx + dy * dy)), ux = dx / len, uy = dy / len;
            Func<Fish, float> rank = f => { float px = f.X - c.X, py = f.Y - c.Y, along = px * ux + py * uy, off = Math.Abs(px * uy - py * ux); return off + Math.Max(0, -along) * 2; };
            var line = FishList.FindAll(f => !f.Type.Special);
            line.Sort((a, b) => rank(a).CompareTo(rank(b)));
            int total = ray.Type.Points;
            var targets = new List<Effect> { new Effect { X = ray.X, Y = ray.Y, Points = ray.Type.Points } };
            foreach (var f in line.GetRange(0, Math.Min(SweepMax, line.Count))) {
                FishList.Remove(f); Score[i] += f.Type.Points; total += f.Type.Points;
                targets.Add(new Effect { X = f.X, Y = f.Y, Points = f.Type.Points });
                Emit("reward", i, false);
                Effects.Add(new Effect { Kind = "burst", X = f.X, Y = f.Y, Life = .85f, Max = .85f, Points = f.Type.Points, Owner = i });
            }
            Emit("sweep", i, false);
            Effects.Add(new Effect { Kind = "sweep", X = c.X, Y = c.Y, Owner = i, Points = total, Targets = targets, Life = 2.2f, Max = 2.2f });
        }

        public void Freeze() { FreezeUntil = Time + 3; Emit("freeze"); }
        public bool Frozen => Time < FreezeUntil;

        public void Step(float dt) {
            dt = Math.Max(0, Math.Min(dt, .05f));
            Time += dt;
            if (Time >= specialAt) { Spawn(Specials[Math.Min(Specials.Length - 1, (int)Math.Floor(random() * Specials.Length))]); specialAt = Time + 12; Emit("entrance"); }
            if (Time >= giantAt) { Spawn(Giants[giantSerial++ % Giants.Length]); giantAt = Time + 40; Emit("entrance", -1, true); }
            if (Time >= monkAt) { Spawn(monkSerial++ % 2 == 1 ? GoldMonk : Monk); monkAt = Time + 45; Emit("entrance", -1, true); }
            if (Bosses.Length > 0 && Time >= bossAt) { Spawn(Bosses[Math.Min(Bosses.Length - 1, (int)Math.Floor(random() * Bosses.Length))]); bossAt = Time + 24; Emit("entrance", -1, true); }
            if (Time >= schoolAt && Time >= FreezeUntil) { SpawnSchool(); schoolAt = Time + 13; }
            while (FishList.Count < 18) Spawn(Regular[Math.Min(Regular.Length - 1, (int)Math.Floor(random() * Regular.Length))]);
            foreach (var f in FishList) {
                if (Time >= FreezeUntil) {
                    f.Age += dt; f.X += f.Dir * f.Speed * dt;
                    if (f.School != 0) f.Y = f.SchoolBaseY + (float)Math.Sin(f.Age * 1.65f + f.SchoolPhase) * 24;
                    else {
                        f.Vy = (float)Math.Sin(f.Age * f.VyFreq + f.Phase) * f.VyAmp + (float)Math.Sin(f.Age * 2 + f.Phase) * 6;
                        f.Y += f.Vy * dt;
                        if ((f.Y < 120 && f.Vy < 0) || (f.Y > 610 && f.Vy > 0)) f.Phase += (float)Math.PI;
                    }
                }
            }
            FishList.RemoveAll(f => { float m = f.School != 0 ? 180 : f.Size * (f.Type.Monk ? 5 : 3); return !(f.X > -m && f.X < W + m); });
            foreach (var s in Shots) {
                s.X += s.Vx * dt; s.Y += s.Vy * dt; s.Life -= dt;
                var hitFish = FishList.Find(f => Dist(f.X, f.Y, s.X, s.Y) < f.Size * (f.Type.Giant || f.Type.Monk ? 1.05f : .68f) || (f.Type.Phoenix && Dist(f.X + f.Dir * f.Size * 2.3f, f.Y - f.Size * .15f, s.X, s.Y) < f.Size * 1.2f));
                if (hitFish != null) { s.Life = 0; Hit(hitFish, s.Owner, s.Damage); }
            }
            Shots.RemoveAll(s => !(s.Life > 0 && s.X > 0 && s.X < W && s.Y > 0 && s.Y < H));
            foreach (var e in Effects) e.Life -= dt;
            Effects.RemoveAll(e => e.Life <= 0);
        }
    }
}
