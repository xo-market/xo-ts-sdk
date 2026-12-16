# Type Alias: OrderPostStatus

```ts
type OrderPostStatus = "live" | "matched" | "delayed" | string & object;
```

What became of an order that XO accepted. A status added later reads as its own string.

- `live`: the order rests on the book. Part of it may have filled at once (see
  [AcceptedOrderResponse.tradeIds](AcceptedOrderResponse.md#tradeids)).
- `matched`: the order filled completely at once.
- `delayed`: the order neither rests nor filled completely, and is done: a `FOK` that could
  not fill completely, or a `FAK` (a market order) whose rest was dropped. XO answers a
  single placement only once its taker delay, and a market order's wait for liquidity, are
  over, so such an order fills no further. What filled is in `makingAmount`, `takingAmount`
  and `tradeIds`; a market order that filled nothing answers `delayed` with `"0"` and no
  trades, and is no longer open. In a batch (`postOrders`, `postOrderBatch`), `delayed`
  is any order that neither rests nor filled completely: read the account's trades with
  `listAccountTrades`, or look the order up with `reconcileOrder({ orderHash })`.
