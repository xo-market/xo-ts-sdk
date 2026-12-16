# Type Alias: OpenOrderStatus

```ts
type OpenOrderStatus = "LIVE" | "MATCHED" | "WAITING" | string & object;
```

Where an open order is, in XO's words. A status added later reads as its own string.

- `LIVE`: nothing has filled yet.
- `MATCHED`: some of it has filled (see [OpenOrder.sizeMatched](OpenOrder.md#sizematched)).
- `WAITING`: a market order held by the order book, its answer pending: it filled nothing
  at once and waits for liquidity until [OpenOrder.waitExpiresAt](OpenOrder.md#waitexpiresat). When the wait ends
  it has filled, or what is left of it is dropped; it never rests on the book.
