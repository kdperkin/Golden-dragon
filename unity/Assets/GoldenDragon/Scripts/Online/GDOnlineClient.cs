// C# port of multiplayer.js: the V10 shared-table client (HTTP polling, ~10 Hz).
// The server owns fish, collisions, cannons and score; this client only sends
// bounded intents (fire, power, freeze) and renders the server's snapshots.
// No Unity dependency: Unity supplies a UnityWebRequest transport (GDUnityTransport).
using System;
using System.Collections.Generic;
using System.Text;
using System.Threading.Tasks;

namespace GoldenDragon.Online {
    public sealed class HttpResult { public int Status; public string Body; }

    public interface IGDTransport {
        /// POST a JSON body to an absolute URL. Must not throw on HTTP error status; throw only on network failure.
        Task<HttpResult> Post(string url, string json, IDictionary<string, string> headers, int timeoutSeconds);
    }

    public sealed class GDOnlineException : Exception {
        public readonly int Status;
        public GDOnlineException(string message, int status = 0) : base(message) { Status = status; }
    }

    // ---------- Snapshot model (field names follow server.js snapshot()) ----------
    public sealed class NetFish { public int Id, School; public string Name; public float X, Y, Dir, Speed, Phase, Age, Health; }
    public sealed class NetShot { public float X, Y; public int Owner; }
    public sealed class NetEffect { public string Kind; public float X, Y, Ex, Ey, Life, Max; public int Owner, Points; }
    public sealed class NetCannon { public float X, Y, Angle, Last; public int Power; }
    public sealed class NetPlayer { public string Name; public bool Connected; }
    public sealed class NetEvent { public int Id, Owner; public string Kind; public bool Special; }

    public sealed class NetSnapshot {
        public int Room, Revision, EventId;
        public float Time, FreezeUntil, CharacterClock;
        public bool FreezeReady;
        public List<NetFish> Fish = new List<NetFish>();
        public List<NetShot> Shots = new List<NetShot>();
        public List<NetEffect> Effects = new List<NetEffect>();
        public NetCannon[] Cannons = new NetCannon[4];
        public int[] Score = new int[4];
        public NetPlayer[] Players = new NetPlayer[4]; // null = empty seat
        public List<NetEvent> Events = new List<NetEvent>();

        public static NetSnapshot From(object o) {
            var s = new NetSnapshot {
                Room = GDJson.I(o, "room"), Revision = GDJson.I(o, "revision"), EventId = GDJson.I(o, "eventId"),
                Time = GDJson.F(o, "time"), FreezeUntil = GDJson.F(o, "freezeUntil"), CharacterClock = GDJson.F(o, "characterClock"),
                FreezeReady = GDJson.B(o, "freezeReady"),
            };
            foreach (var f in GDJson.Arr(o, "fish") ?? new List<object>())
                s.Fish.Add(new NetFish { Id = GDJson.I(f, "id"), School = GDJson.I(f, "school"), Name = GDJson.S(f, "name"), X = GDJson.F(f, "x"), Y = GDJson.F(f, "y"), Dir = GDJson.F(f, "dir", 1), Speed = GDJson.F(f, "speed"), Phase = GDJson.F(f, "phase"), Age = GDJson.F(f, "age"), Health = GDJson.F(f, "health") });
            foreach (var x in GDJson.Arr(o, "shots") ?? new List<object>())
                s.Shots.Add(new NetShot { X = GDJson.F(x, "x"), Y = GDJson.F(x, "y"), Owner = GDJson.I(x, "owner") });
            foreach (var e in GDJson.Arr(o, "effects") ?? new List<object>())
                s.Effects.Add(new NetEffect { Kind = GDJson.S(e, "kind"), X = GDJson.F(e, "x"), Y = GDJson.F(e, "y"), Ex = GDJson.F(e, "ex"), Ey = GDJson.F(e, "ey"), Life = GDJson.F(e, "life"), Max = GDJson.F(e, "max", 1), Owner = GDJson.I(e, "owner"), Points = GDJson.I(e, "points") });
            var cannons = GDJson.Arr(o, "cannons");
            for (int i = 0; i < 4; i++) {
                object c = cannons != null && i < cannons.Count ? cannons[i] : null;
                s.Cannons[i] = new NetCannon { X = GDJson.F(c, "x"), Y = GDJson.F(c, "y"), Angle = GDJson.F(c, "angle"), Last = GDJson.F(c, "last", -10), Power = GDJson.I(c, "power", 1) };
            }
            var score = GDJson.Arr(o, "score");
            for (int i = 0; i < 4 && score != null && i < score.Count; i++) s.Score[i] = score[i] is double ? (int)(double)score[i] : 0;
            var players = GDJson.Arr(o, "players");
            for (int i = 0; i < 4 && players != null && i < players.Count; i++)
                s.Players[i] = players[i] == null ? null : new NetPlayer { Name = GDJson.S(players[i], "name") ?? "Player", Connected = GDJson.B(players[i], "connected") };
            foreach (var e in GDJson.Arr(o, "events") ?? new List<object>()) {
                var data = GDJson.Obj(e, "data");
                s.Events.Add(new NetEvent { Id = GDJson.I(e, "id"), Kind = GDJson.S(e, "kind"), Owner = GDJson.I(data, "owner", -1), Special = GDJson.B(data, "special") });
            }
            return s;
        }
    }

    // ---------- Client ----------
    public sealed class GDOnlineClient {
        readonly IGDTransport transport;
        readonly Func<Task<string>> getToken;
        readonly Func<double> nowMs;
        public string BaseUrl;

        public bool Active { get; private set; }
        public bool Connected { get; private set; }
        public int Seat { get; private set; }
        public int Room { get; private set; }
        public NetSnapshot Snapshot { get; private set; }
        NetSnapshot previous;
        double received, lastJoin, nextPoll;
        string session;
        int generation, seq, eventId = -1;
        bool busy;
        readonly List<string> commands = new List<string>();

        public event Action<NetSnapshot, int> OnState;
        public event Action<string> OnStatus;
        public event Action<NetEvent> OnEvent;

        public GDOnlineClient(IGDTransport transport, Func<Task<string>> getToken, Func<double> nowMs, string baseUrl) {
            this.transport = transport; this.getToken = getToken; this.nowMs = nowMs; BaseUrl = baseUrl.TrimEnd('/'); Seat = 2;
        }

        void Status(string s) { var h = OnStatus; if (h != null) h(s); }

        async Task<object> Request(string route, string body, Dictionary<string, string> headers) {
            HttpResult r;
            try { r = await transport.Post(BaseUrl + "/api/" + route, body, headers, 8); }
            catch (Exception) { throw new GDOnlineException("Online game server unavailable. Start the V10 server first."); }
            object d;
            try { d = GDJson.Parse(r.Body ?? ""); } catch (Exception) { throw new GDOnlineException("Online game server unavailable. Start the V10 server first.", r.Status); }
            if (r.Status < 200 || r.Status >= 300) throw new GDOnlineException(GDJson.S(d, "error") ?? "Online request failed", r.Status);
            return d;
        }

        async Task<Dictionary<string, string>> AuthHeader() {
            return new Dictionary<string, string> { { "Authorization", "Bearer " + await getToken() } };
        }

        static string RoomBody(int room) { return "{\"room\":" + room + "}"; }

        void Apply(object d, bool first) {
            Seat = GDJson.I(d, "seat", Seat);
            var snap = NetSnapshot.From(GDJson.Obj(d, "snapshot"));
            previous = first ? null : Snapshot;
            Snapshot = snap; received = nowMs();
            if (first || eventId < 0 || snap.EventId < eventId) eventId = snap.EventId;
            else {
                foreach (var e in snap.Events) if (e.Id > eventId) { var h = OnEvent; if (h != null) h(e); }
                eventId = snap.EventId;
            }
            Connected = true;
            var st = OnState; if (st != null) st(snap, Seat);
            Status("Online practice · seat " + (Seat + 1));
        }

        public async Task<int> Join(int room) {
            await Leave();
            int g = ++generation; Room = room; Active = true; Status("Connecting to shared table…");
            try {
                var d = await Request("join", RoomBody(room), await AuthHeader());
                if (g != generation) {
                    var h = await AuthHeader(); h["X-GD-Session"] = GDJson.S(d, "session");
                    try { await Request("leave", "{}", h); } catch (Exception) { }
                    throw new GDOnlineException("Join cancelled");
                }
                session = GDJson.S(d, "session"); lastJoin = nowMs(); seq = 0; commands.Clear();
                Apply(d, true);
                nextPoll = nowMs() + 100;
                return Seat;
            } catch (Exception) {
                if (g == generation) { Active = false; Connected = false; }
                throw;
            }
        }

        /// Call every frame. Starts at most one request at a time, roughly every 100 ms.
        public void Tick() {
            if (!Active || busy || nowMs() < nextPoll) return;
            _ = Poll(generation);
        }

        async Task Poll(int g) {
            busy = true; double delay = 100;
            try {
                object d;
                if (!Connected || nowMs() - lastJoin > 25000) {
                    d = await Request("join", RoomBody(Room), await AuthHeader());
                    if (g != generation) return;
                    session = GDJson.S(d, "session"); lastJoin = nowMs(); seq = 0; commands.Clear();
                } else {
                    int n = Math.Min(16, commands.Count);
                    string batch = "[" + string.Join(",", commands.GetRange(0, n).ToArray()) + "]";
                    commands.RemoveRange(0, n);
                    d = await Request("poll", "{\"commands\":" + batch + "}", new Dictionary<string, string> { { "X-GD-Session", session } });
                    if (g != generation) return;
                }
                Apply(d, false);
            } catch (Exception) {
                if (g != generation) return;
                Connected = false; commands.Clear(); Status("Connection lost · reconnecting…"); delay = 1200;
            } finally {
                if (g == generation) { busy = false; nextPoll = nowMs() + delay; }
            }
        }

        bool Push(string json) {
            if (!Active || !Connected || commands.Count >= 16) return false;
            commands.Add(json); return true;
        }

        public bool Fire(float x, float y, bool laser) {
            return Push("{\"kind\":\"fire\",\"x\":" + GDJson.Num(x) + ",\"y\":" + GDJson.Num(y) + ",\"laser\":" + (laser ? "true" : "false") + ",\"seq\":" + (++seq) + "}");
        }
        public bool Power(int delta) { return Push("{\"kind\":\"power\",\"delta\":" + (delta > 0 ? 1 : -1) + ",\"seq\":" + (++seq) + "}"); }
        public bool Freeze() { return Push("{\"kind\":\"freeze\",\"seq\":" + (++seq) + "}"); }

        /// Interpolated view between the last two snapshots, like multiplayer.js frame().
        public NetSnapshot Frame() {
            var s = Snapshot; var p = previous;
            if (s == null) return null;
            if (p == null || !Connected) return s;
            double span = Math.Max(60, Math.Min(200, (s.Time - p.Time) * 1000));
            float a = (float)Math.Min(1, Math.Max(0, (nowMs() - received) / span));
            var old = new Dictionary<int, NetFish>();
            foreach (var f in p.Fish) old[f.Id] = f;
            var view = new NetSnapshot {
                Room = s.Room, Revision = s.Revision, EventId = s.EventId, FreezeUntil = s.FreezeUntil, FreezeReady = s.FreezeReady,
                Time = p.Time + (s.Time - p.Time) * a, CharacterClock = p.CharacterClock + (s.CharacterClock - p.CharacterClock) * a,
                Shots = s.Shots, Effects = s.Effects, Cannons = s.Cannons, Score = s.Score, Players = s.Players, Events = s.Events,
            };
            foreach (var f in s.Fish) {
                NetFish o;
                if (!old.TryGetValue(f.Id, out o)) { view.Fish.Add(f); continue; }
                view.Fish.Add(new NetFish { Id = f.Id, School = f.School, Name = f.Name, Dir = f.Dir, Speed = f.Speed, Phase = f.Phase, Health = f.Health,
                    X = o.X + (f.X - o.X) * a, Y = o.Y + (f.Y - o.Y) * a, Age = o.Age + (f.Age - o.Age) * a });
            }
            return view;
        }

        public async Task Leave() {
            Active = false; Connected = false; ++generation; busy = false; commands.Clear();
            string sid = session; session = null; Snapshot = null; previous = null; eventId = -1; Seat = 2;
            if (sid == null) return;
            try { var h = await AuthHeader(); h["X-GD-Session"] = sid; await Request("leave", "{}", h); }
            catch (Exception) { /* The server lease expires even if the connection is lost. */ }
        }
    }

    // ---------- Supabase sign-in (same calls as accounts.js) ----------
    public sealed class GDSupabaseAuth {
        readonly IGDTransport transport;
        readonly Func<double> nowMs;
        public readonly string Url, PublishableKey;
        string access, refresh;
        double expiresAt;
        public string Email { get; private set; }
        public bool SignedIn { get { return access != null; } }

        public GDSupabaseAuth(IGDTransport transport, Func<double> nowMs, string url, string publishableKey) {
            if (publishableKey == null || publishableKey.StartsWith("sb_secret_")) throw new ArgumentException("Use the public publishable key, never a secret key.");
            this.transport = transport; this.nowMs = nowMs; Url = url.TrimEnd('/'); PublishableKey = publishableKey;
        }

        Dictionary<string, string> Headers() { return new Dictionary<string, string> { { "apikey", PublishableKey } }; }

        async Task<bool> Token(string grant, string body) {
            HttpResult r = await transport.Post(Url + "/auth/v1/token?grant_type=" + grant, body, Headers(), 10);
            object d = null; try { d = GDJson.Parse(r.Body ?? ""); } catch (Exception) { }
            if (r.Status < 200 || r.Status >= 300 || GDJson.S(d, "access_token") == null) {
                string msg = GDJson.S(d, "error_description") ?? GDJson.S(d, "msg") ?? GDJson.S(d, "message") ?? "Sign-in failed";
                throw new GDOnlineException(msg, r.Status);
            }
            access = GDJson.S(d, "access_token"); refresh = GDJson.S(d, "refresh_token") ?? refresh;
            expiresAt = nowMs() + GDJson.F(d, "expires_in", 3600) * 1000;
            var user = GDJson.Obj(d, "user"); Email = GDJson.S(user, "email") ?? Email;
            return true;
        }

        public Task<bool> SignIn(string email, string password) {
            Email = email.Trim();
            return Token("password", "{\"email\":" + GDJson.Quote(Email) + ",\"password\":" + GDJson.Quote(password) + "}");
        }

        /// Returns a valid access token, refreshing it a minute before it expires.
        public async Task<string> GetToken() {
            if (access == null) throw new GDOnlineException("Sign in required", 401);
            if (refresh != null && nowMs() > expiresAt - 60000) await Token("refresh_token", "{\"refresh_token\":" + GDJson.Quote(refresh) + "}");
            return access;
        }

        public void SignOut() { access = null; refresh = null; Email = null; }
    }
}
