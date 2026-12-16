---
"@xomarket/client": patch
---

Market orders that wait for liquidity now work end to end.

- The user stream no longer drops the event of a market order that waits for liquidity (it came as a `ws_frame_invalid` error). It arrives as a `PLACEMENT` with `status: 'WAITING'`, `expiration: null` and the new `waitExpiresAt`, and the `CANCELLATION` or `UPDATE` that ends the wait carries its `reason`, such as `'wait_expired'`.
- Open orders accept the `WAITING` status and show when the wait ends in the new `waitExpiresAt`. `reconcileOrder` reports such an order as `resting`.
- An accepted order has the new `waitSkipped`: why a market order did not wait for what it could not fill.
- A market order's answer is waited for up to 45 seconds instead of 30, so a long hold by XO no longer ends in a timeout.
- A refusal for a signed order that has expired is now `invalid_expiration` instead of `rejected`.
- `delayed` is documented for what it is: the order did not fill completely and is done. It does not fill further.
- Strict mode accepts all of these fields.
