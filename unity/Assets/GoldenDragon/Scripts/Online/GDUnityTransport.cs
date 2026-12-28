// UnityWebRequest transport for GDOnlineClient and GDSupabaseAuth.
// Works in the Editor, desktop, mobile and WebGL builds (WebGL must be served
// from the same origin as the game server, which sends no CORS headers).
using System.Collections.Generic;
using System.Text;
using System.Threading.Tasks;
using UnityEngine.Networking;

namespace GoldenDragon.Online {
    public sealed class GDUnityTransport : IGDTransport {
        public Task<HttpResult> Post(string url, string json, IDictionary<string, string> headers, int timeoutSeconds) {
            var tcs = new TaskCompletionSource<HttpResult>();
            var req = new UnityWebRequest(url, "POST") {
                uploadHandler = new UploadHandlerRaw(Encoding.UTF8.GetBytes(json ?? "{}")),
                downloadHandler = new DownloadHandlerBuffer(),
                timeout = timeoutSeconds,
            };
            req.SetRequestHeader("Content-Type", "application/json");
            foreach (var kv in headers) req.SetRequestHeader(kv.Key, kv.Value);
            var op = req.SendWebRequest();
            op.completed += _ => {
                try {
                    if (req.result == UnityWebRequest.Result.ConnectionError || req.result == UnityWebRequest.Result.DataProcessingError)
                        tcs.TrySetException(new GDOnlineException(req.error ?? "Network error"));
                    else
                        tcs.TrySetResult(new HttpResult { Status = (int)req.responseCode, Body = req.downloadHandler.text });
                } finally { req.Dispose(); }
            };
            return tcs.Task;
        }
    }
}
