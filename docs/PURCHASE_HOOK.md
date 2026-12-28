# Purchase Amount popup: backend hook

The **+** button in the left rail opens the Purchase Amount popup ($1, $5, $10, $20, $100, All).
The game never collects payment details. Each button only builds a request and hands it to the backend:

```js
// Set this once your payment backend is ready (for example after loading your checkout script).
window.GDPurchase.onRequest = async ({ amount, seat, player, room }) => {
  // amount: 1 | 5 | 10 | 20 | 100 | 'all'
  // Open your processor's hosted checkout here (it handles card entry), then credit the player server-side.
  return { ok: true, message: 'Thanks! Points added.' };   // message shows in the popup; ok:true closes it
};
```

- Every click also fires `window` event `gd:purchase` with the same details (handy for analytics).
- With no hook set, the popup says "Purchases are not connected yet."
- Credit points on the **server** after the processor confirms payment; never trust the browser for balances.
