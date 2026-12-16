---
"@xomarket/client": patch
---

Map the order book's socket-limit answers more exactly. A 1008 close is reported as `max_ws_connections_exceeded` only when the gateway gave that reason; any other reason is `ws_server_error`. A `subscription rate limit exceeded` answer now waits at least a second before the subscription is sent again. Pinned the uniform `invalid API credentials` 401 (the key is re-derived once) and the smart-wallet cooldown 429 (a `RateLimitError` carrying `retry_after_ms`).
