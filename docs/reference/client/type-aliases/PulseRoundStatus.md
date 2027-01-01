# Type Alias: PulseRoundStatus

```ts
type PulseRoundStatus = 
  | "scheduled"
  | "active"
  | "closed"
  | "resolved"
  | "delayed"
  | "voided"
  | string & object;
```

Where a round of a pulse series is:

- `scheduled`: it has not started.
- `active`: it is running.
- `closed`: it has ended, and its result is on its way.
- `resolved`: its winner is final.
- `delayed`: its result is late.
- `voided`: it was cancelled.
