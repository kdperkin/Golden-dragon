// Single-player Golden Dragon table for Unity, driven by GDEngine (port of engine.js).
// The player owns seat 3 (bottom-left, index 2), like the browser build; the other three
// seats fire automatically the way game.js does. 1 world unit = 100 game pixels.
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

namespace GoldenDragon {
    public sealed class GDGame : MonoBehaviour {
        public int playerSeat = 2;
        public bool othersAutoFire = true;
        public bool playerLaser;

        const float PPU = 100f;
        GDEngine engine;
        Camera cam;
        Sprite dot;
        readonly Dictionary<int, FishView> fishViews = new Dictionary<int, FishView>();
        readonly List<GameObject> pool = new List<GameObject>();
        readonly List<SpriteRenderer> shotViews = new List<SpriteRenderer>();
        readonly List<GameObject> effectViews = new List<GameObject>();
        Transform[] cannonViews;
        Transform fishRoot, fxRoot;
        GoldenDragonSpriteAnimator cat, mummy;
        float characterClock;
        bool autoAim;

        static Material beamMat;
        static Material BeamMaterial => beamMat != null ? beamMat : (beamMat = new Material(Shader.Find("Sprites/Default")));

        sealed class FishView { public GameObject go; public GoldenDragonSpriteAnimator anim; public SpriteRenderer halo; }

        public GDEngine Engine => engine;

        public static Vector3 ToWorld(float x, float y, float z = 0) => new Vector3((x - GDEngine.W / 2) / PPU, (GDEngine.H / 2 - y) / PPU, z);

        void Awake() {
            engine = new GDEngine();
            cam = Camera.main;
            if (cam == null) { var c = new GameObject("Main Camera"); c.tag = "MainCamera"; cam = c.AddComponent<Camera>(); }
            cam.orthographic = true; cam.orthographicSize = GDEngine.H / 2 / PPU;
            cam.transform.position = new Vector3(0, 0, -10); cam.transform.rotation = Quaternion.identity;
            cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = new Color(.02f, .03f, .08f);

            dot = MakeDot();
            fishRoot = new GameObject("Fish").transform; fishRoot.SetParent(transform, false);
            fxRoot = new GameObject("Effects").transform; fxRoot.SetParent(transform, false);
            BuildBackground();
            BuildCannons();
            cat = Walker("Cat", GoldenDragonSpriteAnimator.Creature.Cat, 1.45f, -30);
            mummy = Walker("Mummy", GoldenDragonSpriteAnimator.Creature.Mummy, 1.42f, -30);
        }

        static Sprite MakeDot() {
            const int n = 64; var t = new Texture2D(n, n, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp };
            var px = new Color32[n * n];
            for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) {
                float d = Vector2.Distance(new Vector2(x + .5f, y + .5f), new Vector2(n / 2f, n / 2f)) / (n / 2f);
                byte a = (byte)(Mathf.Clamp01(1 - d) * 255); px[y * n + x] = new Color32(255, 255, 255, a);
            }
            t.SetPixels32(px); t.Apply();
            return Sprite.Create(t, new Rect(0, 0, n, n), new Vector2(.5f, .5f), n);
        }

        void BuildBackground() {
            var tex = Resources.Load<Texture2D>("GoldenDragon/temple");
            var go = new GameObject("Temple background");
            go.transform.SetParent(transform, false); go.transform.position = new Vector3(0, 0, 10);
            var sr = go.AddComponent<SpriteRenderer>(); sr.sortingOrder = -100;
            if (tex == null) { Debug.LogWarning("GoldenDragon/temple background not found"); return; }
            sr.sprite = Sprite.Create(tex, new Rect(0, 0, tex.width, tex.height), new Vector2(.5f, .5f), 100);
            // Cover the 12.8 x 7.2 table, like the browser's drawImage over the whole canvas.
            go.transform.localScale = new Vector3(GDEngine.W / tex.width, GDEngine.H / tex.height, 1);
        }

        void BuildCannons() {
            cannonViews = new Transform[4];
            var red = Resources.Load<Texture2D>("GoldenDragon/cannon");
            var blue = Resources.Load<Texture2D>("GoldenDragon/cannon_blue");
            for (int i = 0; i < 4; i++) {
                var c = engine.Cannons[i];
                var root = new GameObject("Cannon " + (i + 1)).transform; root.SetParent(transform, false);
                root.position = ToWorld(c.X, c.Y, -1);
                var bs = new GameObject("Base").AddComponent<SpriteRenderer>(); bs.transform.SetParent(root, false);
                bs.sprite = dot; bs.color = i == playerSeat ? new Color(.14f, .48f, .69f, .9f) : new Color(.42f, .21f, .64f, .9f);
                bs.transform.localScale = new Vector3(.8f, .6f, 1); bs.sortingOrder = 40;
                var barrel = new GameObject("Barrel").AddComponent<SpriteRenderer>(); barrel.transform.SetParent(root, false);
                var tex = i == playerSeat ? blue : red;
                if (tex != null) {
                    barrel.sprite = Sprite.Create(tex, new Rect(0, 0, tex.width, tex.height), new Vector2(.5f, .41f), tex.width / .96f);
                }
                barrel.sortingOrder = 41;
                cannonViews[i] = barrel.transform;
            }
        }

        GoldenDragonSpriteAnimator Walker(string name, GoldenDragonSpriteAnimator.Creature c, float width, int order) {
            var go = new GameObject(name); go.SetActive(false); go.transform.SetParent(transform, false);
            var sr = go.AddComponent<SpriteRenderer>(); sr.sortingOrder = order + 60;
            var a = go.AddComponent<GoldenDragonSpriteAnimator>(); a.creature = c; a.displayWidth = width;
            go.SetActive(true);
            return a;
        }

        void Update() {
            float dt = Time.deltaTime;
            HandleInput();
            if (othersAutoFire || autoAim) AutoFire();
            engine.Step(dt);
            if (!engine.Frozen) characterClock += dt;
            SyncFish(); SyncShots(); SyncEffects(); SyncCannons(); SyncWalkers();
        }

        Vector2 ToGame(Vector2 screen) {
            Vector3 w = cam.ScreenToWorldPoint(new Vector3(screen.x, screen.y, 10));
            return new Vector2(w.x * PPU + GDEngine.W / 2, GDEngine.H / 2 - w.y * PPU);
        }

        void HandleInput() {
            var kb = Keyboard.current;
            if (kb != null) {
                if (kb.fKey.wasPressedThisFrame && !engine.Frozen) engine.Freeze();
                if (kb.lKey.wasPressedThisFrame) playerLaser = !playerLaser;
                if (kb.spaceKey.wasPressedThisFrame) autoAim = !autoAim;
                if (kb.rKey.wasPressedThisFrame) { ClearViews(); engine.Reset(0); }
            }
            bool pressed = false; Vector2 pos = default;
            if (Mouse.current != null && Mouse.current.leftButton.isPressed) { pressed = true; pos = Mouse.current.position.ReadValue(); }
            else if (Touchscreen.current != null && Touchscreen.current.primaryTouch.press.isPressed) { pressed = true; pos = Touchscreen.current.primaryTouch.position.ReadValue(); }
            if (pressed) { var g = ToGame(pos); engine.Fire(playerSeat, g.x, g.y, playerLaser); }
        }

        void AutoFire() {
            for (int i = 0; i < 4; i++) {
                if (i == playerSeat && !autoAim) continue;
                if (i != playerSeat && !othersAutoFire) continue;
                var c = engine.Cannons[i];
                var f = engine.Nearest(c.X, c.Y);
                if (f != null && engine.Time - c.Last > .65f + i * .14f) engine.Fire(i, f.X, f.Y, i == playerSeat ? playerLaser : i == 1);
            }
        }

        void SyncFish() {
            var alive = new HashSet<int>();
            foreach (var f in engine.FishList) {
                alive.Add(f.Id);
                if (!fishViews.TryGetValue(f.Id, out var v)) { v = MakeFish(f); fishViews[f.Id] = v; }
                v.go.transform.position = ToWorld(f.X, f.Y, f.Special ? -.2f : 0);
                float vy = Mathf.Sin(f.Age * 2 + f.Phase) * 12;
                float tilt = f.Dir * Mathf.Atan2(-vy, f.Speed) * .65f * Mathf.Rad2Deg;
                v.go.transform.rotation = Quaternion.Euler(0, 0, f.School != 0 ? 0 : tilt);
                v.anim.faceLeft = f.Dir < 0;
                v.anim.frozen = engine.Frozen;
                if (v.halo != null) {
                    float p = .55f + .2f * Mathf.Sin(engine.Time * 3);
                    v.halo.color = new Color(1f, .35f, .87f, p * .55f);
                    v.halo.transform.rotation = Quaternion.identity;
                }
            }
            var dead = new List<int>();
            foreach (var kv in fishViews) if (!alive.Contains(kv.Key)) dead.Add(kv.Key);
            foreach (var id in dead) { Destroy(fishViews[id].go); fishViews.Remove(id); }
        }

        FishView MakeFish(Fish f) {
            var go = new GameObject(f.Type.Name + " #" + f.Id); go.SetActive(false); go.transform.SetParent(fishRoot, false);
            var sr = go.AddComponent<SpriteRenderer>(); sr.sortingOrder = f.Special ? 20 : 10 + (int)(f.Size / 10);
            var a = go.AddComponent<GoldenDragonSpriteAnimator>();
            if (GoldenDragonSpriteAnimator.TryParse(f.Type.Key, out var c)) a.creature = c;
            a.displayWidth = f.Size * 2.45f / PPU;
            a.startPhase = Mathf.Repeat(f.Phase / (Mathf.PI * 2), 1f);
            a.faceLeft = f.Dir < 0;
            SpriteRenderer halo = null;
            if (f.Special) {
                halo = new GameObject("Halo").AddComponent<SpriteRenderer>(); halo.transform.SetParent(go.transform, false);
                halo.sprite = dot; halo.sortingOrder = sr.sortingOrder - 1;
                float d = f.Size * 2.5f / PPU; halo.transform.localScale = new Vector3(d, d, 1);
            }
            go.SetActive(true);
            return new FishView { go = go, anim = a, halo = halo };
        }

        void SyncShots() {
            while (shotViews.Count < engine.Shots.Count) {
                var sr = new GameObject("Shot").AddComponent<SpriteRenderer>(); sr.transform.SetParent(fxRoot, false);
                sr.sprite = dot; sr.sortingOrder = 50; sr.transform.localScale = new Vector3(.18f, .18f, 1); shotViews.Add(sr);
            }
            for (int i = 0; i < shotViews.Count; i++) {
                bool on = i < engine.Shots.Count; shotViews[i].gameObject.SetActive(on);
                if (!on) continue;
                var s = engine.Shots[i];
                shotViews[i].transform.position = ToWorld(s.X, s.Y, -2);
                shotViews[i].color = s.Owner == playerSeat ? new Color(.45f, .85f, 1f) : new Color(1f, .82f, .35f);
            }
        }

        void SyncEffects() {
            foreach (var go in effectViews) Destroy(go);
            effectViews.Clear();
            foreach (var e in engine.Effects) {
                float k = e.Life / e.Max;
                if (e.Kind == "beam") {
                    var go = new GameObject("Beam"); go.transform.SetParent(fxRoot, false);
                    var lr = go.AddComponent<LineRenderer>();
                    lr.positionCount = 2; lr.SetPosition(0, ToWorld(e.X, e.Y, -3)); lr.SetPosition(1, ToWorld(e.Ex, e.Ey, -3));
                    lr.startWidth = .09f; lr.endWidth = .04f; lr.sharedMaterial = BeamMaterial;
                    lr.startColor = lr.endColor = new Color(.5f, .9f, 1f, k); lr.sortingOrder = 55;
                    effectViews.Add(go);
                } else {
                    var sr = new GameObject(e.Kind).AddComponent<SpriteRenderer>(); sr.transform.SetParent(fxRoot, false);
                    sr.sprite = dot; sr.sortingOrder = 52; sr.transform.position = ToWorld(e.X, e.Y, -2.5f);
                    float size = e.Kind == "burst" ? Mathf.Lerp(1.6f, .4f, k) : .5f;
                    sr.transform.localScale = new Vector3(size, size, 1);
                    sr.color = e.Kind == "burst" ? new Color(1f, .85f, .3f, k) : new Color(1f, 1f, 1f, k * .8f);
                    effectViews.Add(sr.gameObject);
                    if (e.Kind == "burst") {
                        var tm = new GameObject("Points").AddComponent<TextMesh>(); tm.transform.SetParent(fxRoot, false);
                        tm.text = "+" + e.Points; tm.characterSize = .09f; tm.fontSize = 48; tm.anchor = TextAnchor.MiddleCenter;
                        tm.color = new Color(1f, .9f, .45f, k); tm.fontStyle = FontStyle.Bold;
                        tm.transform.position = ToWorld(e.X, e.Y - (1 - k) * 40, -3);
                        tm.GetComponent<MeshRenderer>().sortingOrder = 70;
                        effectViews.Add(tm.gameObject);
                    }
                }
            }
        }

        void SyncCannons() {
            for (int i = 0; i < 4; i++) {
                var c = engine.Cannons[i];
                float z = (-c.Angle - Mathf.PI / 2) * Mathf.Rad2Deg;
                float since = engine.Time - c.Last;
                float kick = since < .12f ? (1 - since / .12f) * .08f : 0;
                cannonViews[i].localRotation = Quaternion.Euler(0, 0, z);
                cannonViews[i].localPosition = cannonViews[i].localRotation * new Vector3(0, -kick, 0);
            }
        }

        void SyncWalkers() {
            // Same path as game.js: the cat walks right-to-left along the temple floor.
            float catX = 1380 - (characterClock * 29) % 1500;
            cat.transform.position = ToWorld(catX, 470, -.5f); cat.faceLeft = true; cat.frozen = engine.Frozen;
            float mummyX = -120 + (characterClock * 24 + 700) % 1520;
            mummy.transform.position = ToWorld(mummyX, 560, -.5f); mummy.faceLeft = false; mummy.frozen = engine.Frozen;
        }

        void ClearViews() {
            foreach (var v in fishViews.Values) Destroy(v.go);
            fishViews.Clear();
        }

        void OnGUI() {
            var big = new GUIStyle(GUI.skin.label) { fontSize = 20, fontStyle = FontStyle.Bold };
            var small = new GUIStyle(GUI.skin.label) { fontSize = 13 };
            float x = 12;
            for (int i = 0; i < 4; i++) {
                big.normal.textColor = i == playerSeat ? new Color(.45f, .85f, 1f) : new Color(1f, .85f, .45f);
                GUI.Label(new Rect(x, 8, 220, 28), (i == playerSeat ? "YOU  " : "Seat " + (i + 1) + "  ") + engine.Score[i], big);
                x += 200;
            }
            small.normal.textColor = Color.white;
            GUI.Label(new Rect(12, Screen.height - 26, 900, 22),
                "Click/tap to fire  ·  L laser (" + (playerLaser ? "on" : "off") + ")  ·  F freeze  ·  Space auto-aim (" + (autoAim ? "on" : "off") + ")  ·  R reset   —   Free play, points have no cash value", small);
            if (engine.Frozen) { big.normal.textColor = new Color(.6f, .9f, 1f); GUI.Label(new Rect(Screen.width / 2 - 60, 40, 200, 30), "FROZEN", big); }
        }
    }
}
