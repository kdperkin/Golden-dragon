// The Load pop-up inside every game. Same look and same steps as Load on the CashWorld home page.
// It opens when a player runs out of money or taps the reload button. The CashWorld server says which
// methods are on and how each one works (o.mode), and every request lands in one admin list.
//   order    Cash App and Chime: the tag, the amount and an order code to paste in the note, each with a Copy button
//   checkout PayPal: opens PayPal's own page; the balance updates by itself once it is paid
//   crypto   pick a coin, get the wallet address, then paste the transaction ID
//   manual   send to the handle or picture, then tell us who paid
// This file is shared: golden-dragon/cw-pay.js and cashworld-backend public/game/cw-pay.js must stay the same.
(function (root) {
  const AMOUNTS = [10, 20, 50, 100, 200, 500];
  const CSS = `
#cwLoad{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:10px;background:rgba(2,6,13,.72);font:500 16px/1.4 system-ui,Arial,sans-serif;color:#F1F7FF;text-align:left;letter-spacing:normal;text-transform:none;text-shadow:none;touch-action:auto}
#cwLoad *{box-sizing:border-box;text-shadow:none}
#cwLoad .cwl-box{position:relative;width:min(560px,100%);max-height:100%;overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:18px 20px 20px;border-radius:16px;border:1px solid rgba(56,217,232,.75);background:#050B15f5;box-shadow:0 0 34px rgba(50,205,228,.25)}
#cwLoad h3{margin:0 40px 10px 0;font:600 22px system-ui,Arial,sans-serif;color:#F1F7FF}#cwLoad h3:before{content:"/";color:#E9B94E;font-weight:800;margin-right:8px}
#cwLoad h4{margin:14px 0 10px;font:700 17px system-ui,Arial,sans-serif;color:#F1F7FF}
#cwLoad button,#cwLoad .cwl-gold{all:unset;box-sizing:border-box;cursor:pointer;text-align:center;font:700 16px system-ui,Arial,sans-serif;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#cwLoad button:focus-visible,#cwLoad a:focus-visible,#cwLoad input:focus{outline:2px solid #32CDE4;outline-offset:2px}
#cwLoad .cwl-x{position:absolute;right:10px;top:8px;width:44px;height:44px;font-size:28px;line-height:44px;color:#9DF7FA}
#cwLoad .cwl-kv{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(56,217,232,.25);font-weight:700}#cwLoad .cwl-kv span{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#9FB0C6}
#cwLoad .cwl-out{margin:10px 0 0;padding:10px 12px;border-radius:10px;border:1px solid #E9B94E;background:rgba(233,185,78,.12);color:#FFE7A6;font-weight:700}
#cwLoad .cwl-methods{display:grid;grid-template-columns:1fr 1fr;gap:8px}#cwLoad .cwl-amts{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}
#cwLoad .cwl-m{padding:12px 6px;border-radius:10px;border:1px solid rgba(56,217,232,.4);background:rgba(5,11,21,.6);color:#F1F7FF}#cwLoad .cwl-m.on{border-color:#E9B94E;box-shadow:0 0 0 1px #E9B94E inset;color:#FFE7A6}
#cwLoad .cwl-m[disabled]{opacity:.45;cursor:not-allowed}#cwLoad small{display:block;font-size:12px;font-weight:600;color:#9FB0C6}
#cwLoad label{display:block;margin:12px 0 6px;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#9DF7FA}
#cwLoad input,#cwLoad select{width:100%;padding:12px;border-radius:10px;border:1px solid rgba(56,217,232,.45);background:rgba(5,11,21,.6);color:#F1F7FF;font:500 16px system-ui,Arial,sans-serif;user-select:text;-webkit-user-select:text}
#cwLoad select{background:#0a1220}
#cwLoad p{margin:10px 0 0;color:#9FB0C6;font-size:14px}
#cwLoad .cwl-gold{display:block;width:100%;margin-top:14px;padding:14px;border-radius:10px;border:1px solid #f5d98a;background:linear-gradient(180deg,#FFE7A6,#E9B94E 55%,#c99a38);color:#1b1400;letter-spacing:.06em;text-decoration:none}#cwLoad .cwl-gold[disabled]{opacity:.6}
#cwLoad .cwl-plain{display:block;width:100%;margin-top:8px;padding:11px;border-radius:10px;border:1px solid rgba(56,217,232,.45);color:#F1F7FF}
#cwLoad .cwl-copy{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:8px 0;padding:9px 12px;border:1px solid rgba(255,255,255,.15);border-radius:10px}#cwLoad .cwl-copy b{display:block;font-size:17px;color:#FFE7A6;word-break:break-all;user-select:all;-webkit-user-select:all}
#cwLoad .cwl-copy button{padding:9px 14px;border:1px solid #F1F7FF;border-radius:8px;white-space:nowrap}
#cwLoad img{display:block;width:180px;height:180px;object-fit:contain;margin:8px auto 0;background:#fff;border-radius:10px}
#cwLoad .cwl-msg{margin:12px 0 0;padding:10px 12px;border-radius:10px;border:1px solid #3EE08F;color:#3EE08F;font-weight:700;font-size:14px}#cwLoad .cwl-msg.bad{border-color:#FF8291;color:#FF8291}#cwLoad [hidden]{display:none!important}
@media (max-width:420px){#cwLoad .cwl-amts{grid-template-columns:repeat(3,1fr)}}`;
  let view = null;
  function make(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  const cash = n => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 });
  function button(cls, text, fn) { const b = make('button', cls, text); b.type = 'button'; b.onclick = fn; return b; }
  async function copy(b, value) {
    try { await navigator.clipboard.writeText(value); b.textContent = 'Copied'; }
    catch (e) {   // older phones and embedded browsers
      const t = make('textarea'); t.value = value; t.style.cssText = 'position:fixed;opacity:0'; view.el.append(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (x) {} t.remove(); b.textContent = ok ? 'Copied' : 'Hold to copy';
    }
    setTimeout(() => { b.textContent = 'Copy'; }, 1500);
  }
  function copyRow(label, value) {
    const row = make('div', 'cwl-copy'), left = make('div'), b = button('', 'Copy', () => copy(b, value));
    b.setAttribute('aria-label', 'Copy ' + label); left.append(make('small', '', label), make('b', '', value)); row.append(left, b); return row;
  }
  // While the pop-up is open, taps and typing belong to it, not to the game behind it.
  for (const type of ['keydown', 'keyup', 'keypress']) root.addEventListener(type, e => {
    if (!view) return;
    if (type === 'keydown' && e.key === 'Escape') { close(); return; }
    e.stopImmediatePropagation();
  }, true);

  function close() {
    if (!view) return;
    const v = view; view = null; clearInterval(v.timer); v.el.remove(); if (v.opts.onClose) v.opts.onClose();
  }

  // opts: { api(path, init), balance, game, out (true when the player ran out), onBalance(n), onClose() }
  function open(opts) {
    if (view) return;
    if (!document.getElementById('cwLoadCss')) { const s = make('style'); s.id = 'cwLoadCss'; s.textContent = CSS; document.head.append(s); }
    const el = make('div'), box = make('div', 'cwl-box'); el.id = 'cwLoad'; el.append(box);
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Load your balance');
    for (const t of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'mousemove', 'touchstart', 'touchmove', 'touchend', 'wheel', 'click']) el.addEventListener(t, e => e.stopPropagation());
    const x = button('cwl-x', '×', close); x.setAttribute('aria-label', 'Close');
    const kv = make('div', 'cwl-kv'), bal = make('b', '', opts.balance == null ? '…' : cash(opts.balance)); kv.append(make('span', '', 'Balance'), bal);
    const out = make('div', 'cwl-out', 'You are out of funds. Load your balance to keep playing.'); out.hidden = !opts.out;
    const list = make('div', 'cwl-methods'), step = make('div'), msg = make('div', 'cwl-msg'); msg.hidden = true; msg.setAttribute('role', 'status');
    box.append(x, make('h3', '', 'Reload'), kv, out, make('h4', '', 'Load your balance'), list, step, msg);
    (document.fullscreenElement || document.body).append(el);
    const v = view = { el, opts, timer: 0 };
    let known = opts.balance == null ? null : Number(opts.balance);
    const say = (text, ok) => { msg.textContent = text || ''; msg.className = 'cwl-msg' + (ok ? '' : ' bad'); msg.hidden = !text; };
    async function check(first) {
      try {
        const n = Number((await opts.api('/api/cashier/me')).balance);
        if (view !== v || !Number.isFinite(n)) return;
        bal.textContent = cash(n); if (opts.onBalance) opts.onBalance(n);
        if (!first && known != null && n > known) { out.hidden = true; say(cash(n - known) + ' was added to your balance.', true); }
        known = n;
      } catch (e) {}
    }
    const watch = () => { clearInterval(v.timer); v.timer = setInterval(check, 6000); };   // only while a payment is waiting
    check(true);

    list.append(make('small', '', 'Loading payment options…'));
    opts.api('/api/cashier/load-options?checkout=1').then(r => {
      if (view !== v) return;
      list.innerHTML = '';
      for (const o of r.options) {
        const b = button('cwl-m', o.name, () => { list.querySelectorAll('.cwl-m').forEach(m => m.classList.toggle('on', m === b)); amount(o); });
        if (!o.available) { b.disabled = true; b.append(make('small', '', 'Coming soon')); }
        list.append(b);
      }
      if (!r.options.some(o => o.available)) say('Loading is not set up yet. Please contact support.', false);
    }).catch(e => { if (view === v) { list.innerHTML = ''; say(e.message, false); } });

    function amount(o) {
      say(''); step.innerHTML = ''; list.hidden = false;
      const crypto = o.mode === 'crypto', manual = !(o.mode === 'order' || o.mode === 'checkout' || crypto);
      let coin = null;
      if (crypto) {
        const l = make('label', '', 'Coin to send'); l.htmlFor = 'cwlCoin'; coin = make('select'); coin.id = 'cwlCoin';
        for (const c of o.coins) { const t = make('option', '', c.name); t.value = c.id; coin.append(t); }
        step.append(l, coin);
      }
      if (manual) { step.append(copyRow('Send your payment by ' + o.name + ' to', o.handle || 'Scan the code')); if (o.image) step.append(picture(o)); }
      const input = make('input'), lab = make('label', '', manual ? 'Amount you sent (whole dollars)' : 'Amount to add (whole dollars)');
      input.type = 'number'; input.inputMode = 'numeric'; input.min = 1; input.step = 1; input.id = 'cwlAmt'; lab.htmlFor = 'cwlAmt';
      const chips = make('div', 'cwl-amts');
      const mark = () => chips.childNodes.forEach(c => c.classList.toggle('on', c.textContent === '$' + input.value));
      for (const a of AMOUNTS) chips.append(button('cwl-m', '$' + a, () => { input.value = a; mark(); }));
      input.oninput = mark; const gap = make('div'); gap.style.height = '8px';
      step.append(lab, chips, gap, input);
      let from = null;
      if (manual) { const l = make('label', '', 'Name or handle you paid from'); from = make('input'); from.maxLength = 60; from.id = 'cwlFrom'; l.htmlFor = 'cwlFrom'; from.autocomplete = 'off'; step.append(l, from); }
      step.append(make('p', '', manual ? 'Send the payment first, then tap below. Your balance is added once the payment is confirmed.'
        : crypto ? 'You will get a wallet address and an order code. After you send, paste your transaction ID so we can match it.'
        : o.mode === 'order' ? 'You will get a tag, an amount and an order code. Paste the code in the ' + o.name + ' note.' : 'PayPal opens in a new tab. Your balance is added once PayPal confirms the payment.'));
      const go = button('cwl-gold', manual ? 'I sent the payment' : crypto ? 'Get wallet address' : o.mode === 'order' ? 'Get ' + o.name + ' order code' : 'Pay with PayPal', async () => {
        const n = Number(input.value);
        if (!Number.isInteger(n) || n <= 0) { say('Pick or type a whole dollar amount.', false); return; }
        if (from && !from.value.trim()) { say('Enter the name or handle you paid from.', false); return; }
        say(''); go.disabled = true;
        const tab = o.mode === 'checkout' ? root.open('', '_blank') : null;   // opened inside the tap, or phones block it
        try {
          const path = manual ? '/api/cashier/load' : '/api/cashier/' + (o.mode === 'checkout' ? 'paypal' : o.key) + '/order';
          const d = await opts.api(path, { method: 'POST', body: JSON.stringify(manual ? { amount: n, method: o.key, senderHandle: from.value.trim(), game: opts.game } : { amount: n, game: opts.game, ...(coin ? { coin: coin.value } : {}) }) });
          if (view !== v) { if (tab) tab.close(); return; }
          if (crypto) wallet(n, d, coin.value); else sent(o, n, d, tab, manual);
        } catch (e) { if (tab) tab.close(); if (view === v) say(e.message, false); }
        go.disabled = false;
      });
      step.append(go); go.scrollIntoView({ block: 'nearest' });
    }
    function wallet(n, d, coin) {
      step.innerHTML = ''; list.hidden = true; out.hidden = true;
      const l = make('label', '', 'After you send: transaction ID'), tx = make('input'); tx.id = 'cwlTx'; l.htmlFor = 'cwlTx'; tx.maxLength = 120; tx.autocomplete = 'off'; tx.spellcheck = false;
      const go = button('cwl-gold', 'I sent it', async () => {
        if (!tx.value.trim()) { say('Paste the transaction ID from your wallet.', false); return; }
        go.disabled = true;
        try {
          await opts.api('/api/cashier/crypto/sent', { method: 'POST', body: JSON.stringify({ loadId: d.loadId, coin, txid: tx.value }) });
          if (view !== v) return;
          step.innerHTML = ''; step.append(button('cwl-plain', 'Back to the game', close));
          say('Order ' + d.orderCode + ' sent. Your balance is added once we confirm the transaction.', true); watch();
        } catch (e) { go.disabled = false; if (view === v) say(e.message, false); }
      });
      step.append(make('p', '', 'Send ' + cash(n) + ' worth of ' + d.coin + ' on the ' + d.network + ' network to'), copyRow('Wallet address', d.address), copyRow('Order code', d.orderCode),
        make('p', '', 'Use only the ' + d.network + ' network. Crypto sent on another network, or to a wrong address, is lost and cannot be returned. Your network fee is extra.'), l, tx, go);
      say(''); box.scrollTop = 0;
    }
    function picture(o) { const i = make('img'); i.src = o.image; i.alt = o.name + ' QR code'; return i; }
    function sent(o, n, d, tab, manual) {
      out.hidden = true;
      step.innerHTML = '';
      if (!manual) {
        const url = o.mode === 'checkout' ? d.approveUrl : d.cashtagUrl || d.payUrl;
        if (!/^https:\/\/(cash\.app|app\.chime\.com|([a-z0-9-]+\.)*paypal\.com)\//.test(url || '')) { if (tab) tab.close(); say('That payment link did not look right. Try again.', false); return; }
        list.hidden = true;
        const link = make('a', 'cwl-gold', 'Open ' + o.name); link.href = url; link.target = '_blank'; link.rel = 'noopener';
        if (o.mode === 'order') {
          step.append(make('p', '', 'Send ' + cash(n) + ' on ' + o.name + ' to'), copyRow(d.cashtag ? 'Cashtag' : o.name + ' tag', d.cashtag || d.tag), copyRow('Amount', cash(n)), copyRow('Note (order code)', d.note),
            make('p', '', 'Paste the note exactly as shown, so we can match your payment to order ' + d.orderCode + '.'), link);
          if (/^data:image\//.test(d.image || '')) step.append(make('p', '', 'Or scan this from another phone'), picture({ image: d.image, name: o.name }));
        } else {
          step.append(make('p', '', 'Pay ' + cash(n) + ' on PayPal, then come back here.'), link);
          if (tab) { tab.opener = null; tab.location.href = url; }
        }
      } else list.hidden = true;
      step.append(button('cwl-plain', 'Back to the game', close));
      say(o.mode === 'checkout' ? 'Your balance updates here by itself once you pay.' : 'Your order is saved. Your balance is added once we confirm the payment.', true);
      box.scrollTop = 0; watch();
    }
  }
  root.CWPay = { open, close, isOpen: () => !!view };
})(window);
