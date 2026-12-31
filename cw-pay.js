// Cash App orders and PayPal checkout for the Add Funds box, shared by all three games.
// The CashWorld server decides which way each method works (o.mode) and keeps every payment in one admin list.
//   order    Cash App: shows the cashtag, the amount and an order code to paste in the note
//   checkout PayPal: opens PayPal's own page; the balance updates by itself once it is paid
// Anything else keeps the "send it, then tell us who paid" step in each game.
(function (root) {
  const line = 'display:flex;align-items:center;justify-content:space-between;gap:10px;margin:8px 0;padding:10px 12px;border:1px solid rgba(255,233,196,.3);border-radius:10px;text-align:left';
  function make(tag, css, text) { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  function copyRow(label, value, BTN) {
    const row = make('div', line), left = make('div', 'min-width:0');
    left.append(make('small', 'display:block;opacity:.75', label), make('b', 'word-break:break-all;user-select:all;-webkit-user-select:all', value));
    const b = make('button', BTN + ';min-width:0;margin:0', 'Copy');
    b.onclick = async () => { try { await navigator.clipboard.writeText(value); b.textContent = 'Copied'; } catch (e) { b.textContent = 'Hold to copy'; } setTimeout(() => { b.textContent = 'Copy'; }, 1500); };
    row.append(left, b); return row;
  }
  const handles = o => o.mode === 'order' || o.mode === 'checkout';
  // c: { api, option, amount, money, game, sub, body, status(text), BTN, back(), close() }
  async function start(c) {
    const { option: o, body, BTN } = c, dollars = c.money(c.amount);
    // Opened inside the tap, or phones block it. Filled in once PayPal gives the address.
    const tab = o.mode === 'checkout' ? root.open('', '_blank') : null;
    body.innerHTML = ''; c.status('One moment…');
    const back = make('button', BTN + ';border-color:#8a6a8e;min-width:0', 'Back'); back.onclick = c.back;
    try {
      const path = o.mode === 'order' ? '/api/cashier/cashapp/order' : '/api/cashier/paypal/order';
      const d = await c.api(path, { method: 'POST', body: JSON.stringify({ amount: c.amount, game: c.game }) });
      c.status('');
      const url = o.mode === 'order' ? d.cashtagUrl : d.approveUrl;
      if (!/^https:\/\/(cash\.app|([a-z0-9-]+\.)*paypal\.com)\//.test(url || '')) throw new Error('That payment link did not look right. Try again.');
      const open = make('a', BTN + ';display:inline-block;text-decoration:none', o.mode === 'order' ? 'Open Cash App' : 'Open PayPal');
      open.href = url; open.target = '_blank'; open.rel = 'noopener';
      if (o.mode === 'order') {
        c.sub.textContent = 'Send ' + dollars + ' on Cash App. Paste the note so we can match your payment.';
        body.append(copyRow('Cashtag', d.cashtag, BTN), copyRow('Amount', dollars, BTN), copyRow('Note', d.note, BTN));
      } else {
        c.sub.textContent = 'Pay ' + dollars + ' on PayPal, then come back here. Your balance updates by itself.';
        if (tab) { tab.opener = null; tab.location.href = url; }
      }
      const done = make('button', BTN, 'Done'); done.onclick = c.close;
      body.append(open, done);
    } catch (e) { if (tab) tab.close(); c.status(e.message); body.append(back); }
  }
  root.CWPay = { handles, start };
})(window);
