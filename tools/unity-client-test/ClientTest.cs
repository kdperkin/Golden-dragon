// Runs the Unity online client (GDOnlineClient) against the real V10 server with a fake gateway.
using System; using System.Collections.Generic; using System.Diagnostics; using System.Net.Http; using System.Text; using System.Threading.Tasks;
using GoldenDragon.Online;

sealed class HttpTransport : IGDTransport {
    static readonly HttpClient http = new HttpClient();
    public async Task<HttpResult> Post(string url, string json, IDictionary<string,string> headers, int timeout) {
        var req = new HttpRequestMessage(HttpMethod.Post, url) { Content = new StringContent(json, Encoding.UTF8, "application/json") };
        foreach (var kv in headers) req.Headers.TryAddWithoutValidation(kv.Key, kv.Value);
        var res = await http.SendAsync(req);
        return new HttpResult { Status = (int)res.StatusCode, Body = await res.Content.ReadAsStringAsync() };
    }
}

static class ClientTest {
    static readonly Stopwatch clock = Stopwatch.StartNew();
    static double Now() { return clock.Elapsed.TotalMilliseconds; }
    static int fails;
    static void Check(string name, bool ok) { Console.WriteLine((ok ? "PASS " : "FAIL ") + name); if (!ok) fails++; }

    static async Task Run(string url) {
        var t = new HttpTransport();
        var a = new GDOnlineClient(t, () => Task.FromResult("test-1"), Now, url);
        var b = new GDOnlineClient(t, () => Task.FromResult("test-2"), Now, url);
        var bad = new GDOnlineClient(t, () => Task.FromResult("bad"), Now, url);
        try { await bad.Join(0); Check("bad token rejected", false); } catch (GDOnlineException e) { Check("bad token rejected (" + e.Status + ")", e.Status == 401); }

        int sa = await a.Join(0), sb = await b.Join(0);
        Check("two clients get different seats (" + sa + "," + sb + ")", sa != sb);
        Check("snapshot has 18+ fish", a.Snapshot.Fish.Count >= 18);
        Check("both players listed", b.Snapshot.Players[sa] != null && b.Snapshot.Players[sb] != null);

        var events = new List<string>(); a.OnEvent += e => events.Add(e.Kind);
        // Fire at fish for ~4 s from client A, polling both like Update() would.
        double end = Now() + 4000, lastFire = 0; int firstRev = a.Snapshot.Revision;
        while (Now() < end) {
            a.Tick(); b.Tick();
            if (a.Connected && Now() - lastFire > 220 && a.Snapshot.Fish.Count > 0) {
                var f = a.Snapshot.Fish[0]; a.Fire(f.X, f.Y, false); lastFire = Now();
            }
            await Task.Delay(16);
        }
        Check("snapshots advance (revision " + firstRev + " -> " + a.Snapshot.Revision + ")", a.Snapshot.Revision > firstRev);
        Check("server confirmed shots (events: " + events.Count + ")", events.Contains("shot"));
        Check("both clients see the same table", Math.Abs(a.Snapshot.Time - b.Snapshot.Time) < 0.5f);
        Check("score is server-owned and shared (A=" + a.Snapshot.Score[sa] + ")", a.Snapshot.Score[sa] == b.Snapshot.Score[sa]);
        var view = a.Frame(); Check("interpolated frame has fish", view != null && view.Fish.Count > 0);

        a.Power(1); a.Freeze(); end = Now() + 600;
        while (Now() < end) { a.Tick(); b.Tick(); await Task.Delay(16); }
        Check("power command applied (power " + a.Snapshot.Cannons[sa].Power + ")", a.Snapshot.Cannons[sa].Power == 2);
        Check("freeze shared with other player", b.Snapshot.FreezeUntil > b.Snapshot.Time);

        await b.Leave();
        end = Now() + 400; while (Now() < end) { a.Tick(); await Task.Delay(16); }
        Check("leave frees the seat", a.Snapshot.Players[sb] == null);
        await a.Leave();
        Check("client inactive after leave", !a.Active && !a.Connected);

        // Sign-in, then join with the Supabase access token.
        string authUrl = url.Replace(":8099", ":8100");
        var auth = new GDSupabaseAuth(t, Now, authUrl, "sb_publishable_mock");
        try { await auth.SignIn("player@example.com", "wrong"); Check("wrong password rejected", false); } catch (GDOnlineException e) { Check("wrong password rejected: " + e.Message, e.Message.Contains("Invalid")); }
        await auth.SignIn("player@example.com", "right-pass");
        Check("signed in", auth.SignedIn && auth.Email == "player@example.com");
        var c = new GDOnlineClient(t, auth.GetToken, Now, url);
        int sc = await c.Join(1);
        Check("join with account token (room 2, seat " + sc + ")", c.Connected && c.Snapshot.Room == 1);
        Check("token refreshed before expiry", await auth.GetToken() == "test-4");
        await c.Leave();
        bool secretRefused = false; try { new GDSupabaseAuth(t, Now, authUrl, "sb_secret_x"); } catch (ArgumentException) { secretRefused = true; }
        Check("secret key refused", secretRefused);
    }

    static int Main(string[] args) {
        try { Run(args.Length > 0 ? args[0] : "http://127.0.0.1:8099").Wait(); }
        catch (Exception e) { Console.WriteLine("FAIL exception: " + e); fails++; }
        Console.WriteLine(fails == 0 ? "All Unity client checks passed" : fails + " check(s) failed");
        return fails == 0 ? 0 : 1;
    }
}
