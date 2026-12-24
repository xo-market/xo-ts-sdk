---
"@xomarket/client": minor
---

The `market` topic takes `deltasOnly: true`, for readers that keep their own books: placements and cancels send only `price_change`, without the full `book` of each outcome that otherwise follows each one. A `book` still comes when the stream opens, after every reconnect, after every fill and after the service fell behind. See [Real-time data](docs/realtime.md#stream-only-the-changes).

The book versions come through, with or without `deltasOnly`, so a missed change shows:

- `PriceChangeEvent` has `firstUpdateId`, `finalUpdateId` and `prevFinalUpdateId`.
- `MarketBookEvent` and `OrderBook` have `lastUpdateId`.

Each is `null` when the service sends none.

`PriceChange.hash` is now `string | null`: it is `null` with `deltasOnly`, which does not send it. Code that builds these output types by hand, such as test fakes, adds the new keys as `null`.

The stream also accepts the service's new `price_change` and `book` fields with `strictResponses`, and a `price_change` entry without `hash`.
