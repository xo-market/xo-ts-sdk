# Type Alias: UserOrderEventKind

```ts
type UserOrderEventKind = "PLACEMENT" | "UPDATE" | "CANCELLATION" | "REJECTED" | string & object;
```

What happened to an order, in an [UserOrderEvent](UserOrderEvent.md):

- `PLACEMENT`: the order rests on the book, or, with `status: 'WAITING'`, a market order
  that filled nothing at once waits for liquidity until `waitExpiresAt`.
- `UPDATE`: some of it filled (`status: 'MATCHED'` once all of it has, or once a market
  order's wait ended in a fill, with `reason: 'filled'`: that fill can be partial, and the
  rest is dropped).
- `CANCELLATION`: it was cancelled: by you, by a mass cancel, by its expiry or by the market
  closing, or a market order's wait ended without a fill (`reason`, such as
  `'wait_expired'`).
- `REJECTED`: it was refused before it rested, so it has no id.

A kind added later reads as its own string.
