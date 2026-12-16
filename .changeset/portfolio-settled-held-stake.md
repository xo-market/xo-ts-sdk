---
"@xomarket/client": patch
---

Portfolio positions accept `settledHeldStake`, the fee-inclusive cost of the shares still held at settlement. Strict mode no longer rejects the portfolio, which the backend now sends with this field.
