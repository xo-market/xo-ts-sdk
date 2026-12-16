---
"@xomarket/client": minor
---

Read more of the account. `fetchAccountPnl()` reads the profit and loss as XO's portfolio page shows it: cash, portfolio value, realized, unrealized and total profit and loss, and each open position valued at what selling it now would return after estimated fees. `fetchProfilePnl({ username })` reads the same for any public profile, on both clients, and answers `hidden: true` for a private one. `fetchTradingSettings()` and `updateTradingSettings()` read and replace the account's saved max slippage per market family; the update is sent once, never retried, and needs a key with `account:write`. `fetchMfaStatus()` says whether withdrawal MFA is on. `fetchUserPnl()` is unchanged: it still reads XO's older calculation.
