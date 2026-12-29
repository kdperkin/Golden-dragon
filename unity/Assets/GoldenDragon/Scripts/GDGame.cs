// Golden Dragon table for Unity. Local practice is driven by GDEngine (port of engine.js);
// online play renders snapshots from the V10 Node server through GDOnlineClient (port of
// multiplayer.js), and the server owns fish, collisions, cannons and score.
// In local practice the player owns seat 3 (index 2) and the other seats fire automatically.
// 1 world unit = 100 game pixels.
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;
using GoldenDragon.Online;

namespace GoldenDragon {
    public sealed class GDGame : MonoBehaviour {
        public int playerSeat = 2;
        public bool othersAutoFire = true;
        public bool playerLaser = true;   // tap game: lightning by default (L switches to regular shots)

        [Header("Online (V10 server and Golden Dragon Supabase project)")]
        public string serverUrl = "http://localhost:8080";
        public string supabaseUrl = "https://eidcgiivrerwtlnzifsr.supabase.co";
        [Tooltip("Public publishable key from account-config.js. Never put a secret or service-role key here.")]
        public string supabasePublishableKey = "sb_publishable_tftkAsCLkyXOLHiJJ4fhuQ_ovLnoW-6";

        enum Mode { Menu, Local, Online }
        Mode mode = Mode.Menu;
        GDUnityTransport transport;
        GDSupabaseAuth auth;
        GDOnlineClient online;
        string email = "", password = "", status = "", error = "";
        int room;
        bool working;
        float lastSend;
        readonly Dictionary<int, Fish> netFish = new Dictionary<int, Fish>();
        SpriteRenderer[] cannonBases, cannonBarrels;
        Sprite redCannon, blueCannon;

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
            transport = new GDUnityTransport();
            serverUrl = PlayerPrefs.GetString("gd.server", serverUrl);
            email = PlayerPrefs.GetString("gd.email", "");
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
            cannonBases = new SpriteRenderer[4]; cannonBarrels = new SpriteRenderer[4];
            var red = Resources.Load<Texture2D>("GoldenDragon/cannon");
            var blue = Resources.Load<Texture2D>("GoldenDragon/cannon_blue");
            if (red != null) redCannon = Sprite.Create(red, new Rect(0, 0, red.width, red.height), new Vector2(.5f, .41f), red.width / .96f);
            if (blue != null) blueCannon = Sprite.Create(blue, new Rect(0, 0, blue.width, blue.height), new Vector2(.5f, .41f), blue.width / .96f);
            for (int i = 0; i < 4; i++) {
                var c = engine.Cannons[i];
                var root = new GameObject("Cannon " + (i + 1)).transform; root.SetParent(transform, false);
                root.position = ToWorld(c.X, c.Y, -1);
                var bs = new GameObject("Base").AddComponent<SpriteRenderer>(); bs.transform.SetParent(root, false);
                bs.sprite = dot; bs.transform.localScale = new Vector3(.8f, .6f, 1); bs.sortingOrder = 40;
                var barrel = new GameObject("Barrel").AddComponent<SpriteRenderer>(); barrel.transform.SetParent(root, false);
                barrel.sortingOrder = 41;
                cannonViews[i] = barrel.transform; cannonBases[i] = bs; cannonBarrels[i] = barrel;
            }
            RefreshSeatColors();
        }

        void RefreshSeatColors() {
            for (int i = 0; i < 4; i++) {
                bool mine = i == playerSeat;
                cannonBases[i].color = mine ? new Color(.14f, .48f, .69f, .9f) : new Color(.42f, .21f, .64f, .9f);
                cannonBarrels[i].sprite = mine ? blueCannon : redCannon;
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
            if (mode == Mode.Online) {
                online.Tick();
                var view = online.Frame();
                if (view != null) {
                    if (playerSeat != online.Seat) { playerSeat = online.Seat; RefreshSeatColors(); }
                    LoadSnapshot(view);
                }
                HandleInput();
            } else {
                HandleInput();
                if (othersAutoFire || autoAim) AutoFire();
                engine.Step(dt);
                if (!engine.Frozen) characterClock += dt;
            }
            SyncFish(); SyncShots(); SyncEffects(); SyncCannons(); SyncWalkers();
        }

        // Copies a server snapshot into the engine's lists so the same renderer draws it.
        void LoadSnapshot(NetSnapshot s) {
            engine.Time = s.Time; engine.FreezeUntil = s.FreezeUntil; characterClock = s.CharacterClock;
            engine.FishList.Clear();
            var seen = new HashSet<int>();
            foreach (var nf in s.Fish) {
                int t; if (!GDEngine.TryType(nf.Name, out t)) continue;
                Fish f; if (!netFish.TryGetValue(nf.Id, out f)) { f = new Fish { Id = nf.Id, TypeIndex = t, Type = GDEngine.Types[t] }; netFish[nf.Id] = f; }
                f.X = nf.X; f.Y = nf.Y; f.Dir = nf.Dir; f.Speed = nf.Speed; f.Phase = nf.Phase; f.Age = nf.Age; f.Health = nf.Health; f.School = nf.School;
                engine.FishList.Add(f); seen.Add(nf.Id);
            }
            var gone = new List<int>(); foreach (var id in netFish.Keys) if (!seen.Contains(id)) gone.Add(id);
            foreach (var id in gone) netFish.Remove(id);
            engine.Shots.Clear();
            foreach (var x in s.Shots) engine.Shots.Add(new Shot { X = x.X, Y = x.Y, Owner = x.Owner, Life = 1 });
            engine.Effects.Clear();
            foreach (var e in s.Effects) engine.Effects.Add(new Effect { Kind = e.Kind, X = e.X, Y = e.Y, Ex = e.Ex, Ey = e.Ey, Life = e.Life, Max = e.Max, Owner = e.Owner, Points = e.Points });
            for (int i = 0; i < 4; i++) {
                var c = engine.Cannons[i]; var n = s.Cannons[i];
                c.X = n.X; c.Y = n.Y; c.Angle = n.Angle; c.Power = n.Power; c.Last = n.Last;
                cannonViews[i].parent.gameObject.SetActive(s.Players[i] != null);
            }
            engine.Score = (int[])s.Score.Clone();
        }

        Vector2 ToGame(Vector2 screen) {
            Vector3 w = cam.ScreenToWorldPoint(new Vector3(screen.x, screen.y, 10));
            return new Vector2(w.x * PPU + GDEngine.W / 2, GDEngine.H / 2 - w.y * PPU);
        }

        void HandleInput() {
            if (mode == Mode.Menu) return;
            var kb = Keyboard.current;
            bool net = mode == Mode.Online;
            if (kb != null) {
                if (kb.lKey.wasPressedThisFrame) playerLaser = !playerLaser;
                if (kb.escapeKey.wasPressedThisFrame) { BackToMenu(); return; }
                if (net) {
                    if (kb.fKey.wasPressedThisFrame) online.Freeze();
                    if (kb.upArrowKey.wasPressedThisFrame) online.Power(1);
                    if (kb.downArrowKey.wasPressedThisFrame) online.Power(-1);
                } else {
                    if (kb.fKey.wasPressedThisFrame && !engine.Frozen) engine.Freeze();
                    if (kb.spaceKey.wasPressedThisFrame) autoAim = !autoAim;
                    if (kb.rKey.wasPressedThisFrame) { ClearViews(); engine.Reset(0); }
                    var c = engine.Cannons[playerSeat];
                    if (kb.upArrowKey.wasPressedThisFrame) c.Power = Mathf.Min(10, c.Power + 1);
                    if (kb.downArrowKey.wasPressedThisFrame) c.Power = Mathf.Max(1, c.Power - 1);
                }
            }
            bool pressed = false; Vector2 pos = default;
            if (Mouse.current != null && Mouse.current.leftButton.isPressed) { pressed = true; pos = Mouse.current.position.ReadValue(); }
            else if (Touchscreen.current != null && Touchscreen.current.primaryTouch.press.isPressed) { pressed = true; pos = Touchscreen.current.primaryTouch.position.ReadValue(); }
            if (!pressed) return;
            var g = ToGame(pos);
            g.x = Mathf.Clamp(g.x, 0, GDEngine.W); g.y = Mathf.Clamp(g.y, 0, GDEngine.H);
            if (!net) { engine.Fire(playerSeat, g.x, g.y, playerLaser); return; }
            // Send at the cannon's own cooldown so the server's 35-commands-per-second limit is never hit.
            if (Time.unscaledTime - lastSend >= (playerLaser ? .17f : .21f) && online.Fire(g.x, g.y, playerLaser)) lastSend = Time.unscaledTime;
        }

        // ---------- Modes ----------
        void StartLocal() {
            ClearViews(); netFish.Clear(); engine.Reset(0); playerSeat = 2; RefreshSeatColors();
            foreach (var v in cannonViews) v.parent.gameObject.SetActive(true);
            mode = Mode.Local; error = "";
        }

        async void SignInAndJoin() {
            if (working) return;
            working = true; error = ""; status = "Signing in…";
            try {
                PlayerPrefs.SetString("gd.server", serverUrl); PlayerPrefs.SetString("gd.email", email); PlayerPrefs.Save();
                if (auth == null || !auth.SignedIn || auth.Email != email.Trim()) {
                    auth = new GDSupabaseAuth(transport, Now, supabaseUrl, supabasePublishableKey);
                    await auth.SignIn(email, password);
                }
                password = "";
                if (online != null) await online.Leave();
                online = new GDOnlineClient(transport, auth.GetToken, Now, serverUrl);
                online.OnStatus += s => status = s;
                ClearViews(); netFish.Clear();
                await online.Join(room);
                mode = Mode.Online;
            } catch (System.Exception e) {
                error = e.Message; status = "";
            } finally { working = false; }
        }

        async void BackToMenu() {
            if (mode == Mode.Online && online != null) { var o = online; mode = Mode.Menu; await o.Leave(); }
            mode = Mode.Menu; status = ""; StartLocalAttract();
        }

        void StartLocalAttract() {
            ClearViews(); netFish.Clear(); engine.Reset(0); playerSeat = 2; RefreshSeatColors();
            foreach (var v in cannonViews) v.parent.gameObject.SetActive(true);
        }

        static double Now() { return Time.realtimeSinceStartupAsDouble * 1000.0; }

        void OnDestroy() { if (online != null) _ = online.Leave(); }

        void AutoFire() {
            for (int i = 0; i < 4; i++) {
                if (i == playerSeat && !autoAim) continue;
                if (i != playerSeat && !othersAutoFire) continue;
                var c = engine.Cannons[i];
                var f = engine.Nearest(c.X, c.Y);
                if (f != null && engine.Time - c.Last > .65f + i * .14f) engine.Fire(i, f.X, f.Y, i == playerSeat ? playerLaser : true);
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
            if (mode == Mode.Menu) { MenuGUI(); return; }
            TableGUI();
        }

        void MenuGUI() {
            float w = 420, h = 470, x = (Screen.width - w) / 2, y = (Screen.height - h) / 2;
            GUI.Box(new Rect(x - 10, y - 10, w + 20, h + 20), "");
            var title = new GUIStyle(GUI.skin.label) { fontSize = 26, fontStyle = FontStyle.Bold, alignment = TextAnchor.MiddleCenter };
            title.normal.textColor = new Color(1f, .85f, .4f);
            GUILayout.BeginArea(new Rect(x, y, w, h));
            GUILayout.Label("GOLDEN DRAGON", title, GUILayout.Height(40));
            GUILayout.Label("Free play · points have no cash value");
            GUILayout.Space(8);
            if (GUILayout.Button("Local practice (offline, simulated opponents)", GUILayout.Height(34))) StartLocal();
            if (UnityEngine.Application.CanStreamedLevelBeLoaded(GDSlots.SceneName) && GUILayout.Button("Golden Dragon Slots (free play)", GUILayout.Height(34))) { UnityEngine.SceneManagement.SceneManager.LoadScene(GDSlots.SceneName); GUILayout.EndArea(); return; }
            GUILayout.Space(14);
            GUILayout.Label("Online shared table (up to 4 players)");
            GUILayout.Label("Game server"); serverUrl = GUILayout.TextField(serverUrl);
            GUILayout.Label("Email"); email = GUILayout.TextField(email);
            GUILayout.Label("Password"); password = GUILayout.PasswordField(password, '•');
            GUILayout.BeginHorizontal(); GUILayout.Label("Room", GUILayout.Width(50));
            room = GUILayout.Toolbar(room, new[] { "1", "2", "3" }); GUILayout.EndHorizontal();
            GUI.enabled = !working && email.Trim().Length > 0 && (password.Length > 0 || (auth != null && auth.SignedIn));
            if (GUILayout.Button(working ? "Connecting…" : "Sign in and join", GUILayout.Height(34))) SignInAndJoin();
            GUI.enabled = true;
            if (status.Length > 0) GUILayout.Label(status);
            if (error.Length > 0) { var es = new GUIStyle(GUI.skin.label); es.normal.textColor = new Color(1f, .5f, .5f); GUILayout.Label(error, es); }
            GUILayout.EndArea();
        }

        void TableGUI() {
            var big = new GUIStyle(GUI.skin.label) { fontSize = 20, fontStyle = FontStyle.Bold };
            var small = new GUIStyle(GUI.skin.label) { fontSize = 13 };
            float x = 12;
            bool net = mode == Mode.Online;
            var players = net && online.Snapshot != null ? online.Snapshot.Players : null;
            for (int i = 0; i < 4; i++) {
                string label;
                if (i == playerSeat) label = "YOU";
                else if (net) label = players != null && players[i] != null ? players[i].Name + (players[i].Connected ? "" : " (away)") : "Open seat";
                else label = "Seat " + (i + 1);
                big.normal.textColor = i == playerSeat ? new Color(.45f, .85f, 1f) : new Color(1f, .85f, .45f);
                GUI.Label(new Rect(x, 8, 240, 28), label + "  " + engine.Score[i], big);
                x += 230;
            }
            small.normal.textColor = Color.white;
            string help = "Click/tap to fire  ·  ↑/↓ power " + engine.Cannons[playerSeat].Power + "  ·  L laser (" + (playerLaser ? "on" : "off") + ")  ·  F freeze  ·  ";
            help += net ? "Esc leave table" : "Space auto-aim (" + (autoAim ? "on" : "off") + ")  ·  R reset  ·  Esc menu";
            GUI.Label(new Rect(12, Screen.height - 26, 1100, 22), help + "   —   Free play, points have no cash value", small);
            if (net) GUI.Label(new Rect(12, Screen.height - 46, 600, 22), status + "  ·  room " + (online.Room + 1), small);
            if (engine.Frozen) { big.normal.textColor = new Color(.6f, .9f, 1f); GUI.Label(new Rect(Screen.width / 2 - 60, 40, 200, 30), "FROZEN", big); }
        }
    }
}
