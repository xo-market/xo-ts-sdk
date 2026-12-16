---
"@xomarket/client": patch
---

A note on 0.6.1 for code that builds order outputs by hand, such as test fakes or mocks: 0.6.1 added required keys to these output types, so an object written by hand without them no longer type-checks. Add each one as `null`:

- `OpenOrder`: `waitExpiresAt`. This reaches `ReconciledOrder` too, through its `resting` state.
- `AcceptedOrderResponse`: `waitSkipped`. This reaches `OrderResponse` too, which placing one order or a batch returns.
- `UserOrderEvent`: `waitExpiresAt`. Its `reason` is not new, but it now also says why a market order's wait ended.

Nothing changes for code that only reads these types.
