---
"@xomarket/client": minor
---

Read the pulse series: one asset and one round length each, such as BTC every 5 minutes. On both clients, with no credentials: `fetchPulseBoard()` reads every running series with the round that trades now and the one before it, `fetchPulseSeries({ slug })` one series with its recent, live and next rounds, `fetchPulseRound({ slug })` one round with its series, `listPulseRounds({ seriesSlug })` the rounds of one series a page at a time, by status and start time, and `fetchPulsePrices({ feedIds, method })` the recent prices its rounds settle on, for a chart. A round carries its opening and closing price, its winner (`up` or `down`), its `conditionId` and the `tokenId` of each outcome to trade it with.
