# Type Alias: StoryQuoteState

```ts
type StoryQuoteState = 
  | "QUOTED"
  | "PENDING"
  | "CREATING"
  | "CREATED"
  | "APPROVED"
  | "MATCHING"
  | "ACTIVE"
  | "CANCELLED"
  | "FAILED"
  | "PROPOSED"
  | "RESOLVED"
  | "REFUND_DUE"
  | "CLOSED"
  | "REFUNDED"
  | "FILL_AFTER_FAILURE"
  | string & object;
```

The state of a quote and of the story placed from it: `QUOTED` (not accepted), then
`PENDING`, `CREATING`, `CREATED`, `APPROVED` and `MATCHING` while it is placed; `ACTIVE` once
placed; `CANCELLED` when it was not; `FAILED` when placing failed, though XO can still find a
fill after it; `FILL_AFTER_FAILURE` while XO reconciles that late fill; then `PROPOSED`, `RESOLVED`, `REFUND_DUE`, `CLOSED` and `REFUNDED` as it settles.
