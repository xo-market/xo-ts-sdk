# Type Alias: StoryStatus

```ts
type StoryStatus = 
  | "pending"
  | "live"
  | "won"
  | "lost"
  | "refund_pending"
  | "refunded"
  | "failed"
  | "cancelled"
  | string & object;
```

Where a story stands, for its owner: `pending` (being placed), `live` (placed, not decided),
`won`, `lost`, `refund_pending` and `refunded` (a refund is never shown as lost), `failed`
or `cancelled` (never placed).
