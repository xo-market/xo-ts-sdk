# Type Alias: PnlValuation

```ts
type PnlValuation = 
  | "executable"
  | "partial"
  | "no_executable_quote"
  | "shares_reserved"
  | "pending"
  | "settled"
  | "unavailable"
  | "product"
  | "trading_paused"
  | "trading_closed"
  | string & object;
```

How an open position was valued, in XO's words. A way added later reads as its own string.

- `executable`: the book can take the whole holding now; valued at the net proceeds.
- `partial`: the book can take part of it now ([AccountPnlQuote.partial](AccountPnlQuote.md#partial)).
- `no_executable_quote`: no bid to sell into.
- `shares_reserved`: the shares are held by open sell orders.
- `pending`, `settled`: the market is settling or settled; valued at its payout.
- `unavailable`, `product`, `trading_paused`, `trading_closed`: the position cannot be sold
  on the book now.
