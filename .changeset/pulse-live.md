---
"@xomarket/client": minor
---

Follow the pulse series live. `subscribe` takes two new topics, on both clients and with no credentials:

- `pulse`: a `round_opened` event when a round starts and its opening price is known, and a `round_resolved` event when its winner is. Name the series in `seriesSlugs`, or leave it out for every series.
- `pulse_prices`: a `price` event about once a second for each feed in `feedIds`, at the `method` the series settles on.

`SubscriptionEvent`, `SubscriptionTopic` and `XoError.topic` have the new topics, so a `switch` that must cover every topic needs two more cases.
