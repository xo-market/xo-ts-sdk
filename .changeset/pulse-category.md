---
"@xomarket/client": minor
---

Limit figures to one pulse series, or to any category: `fetchPulseStats`, `listPositions` (your own positions, on a signed-in client) and `listActivity` take `categoryId`, the `categoryId` of a pulse series.

`fetchPulseStats` now takes a request first and the options second, like the other methods. If you pass it options, write `fetchPulseStats({}, { timeout })` in place of `fetchPulseStats({ timeout })`; the old form throws `invalid_input`.
