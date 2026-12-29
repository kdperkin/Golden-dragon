// ============================================================
//  Live CashWorld balance for the Golden Dragon pages. Opens one stream to the backend
//  (GET /api/balance/stream). The server pushes the balance the moment it changes, so the
//  page does not need to poll. Reconnects on its own; the page's slower poll is the fallback.
// ============================================================
(function () {
  function open(api, token, onBalance) {
    if (!window.EventSource || !token) return null;
    var es = new EventSource(api.replace(/\/$/, '') + '/api/balance/stream?token=' + encodeURIComponent(token));
    es.onmessage = function (e) {
      try { var b = JSON.parse(e.data).balance; if (typeof b === 'number') onBalance(b); } catch (err) {}
    };
    return es;
  }
  window.CWLive = { open: open };
})();
