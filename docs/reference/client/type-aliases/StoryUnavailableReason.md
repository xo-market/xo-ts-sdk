# Type Alias: StoryUnavailableReason

```ts
type StoryUnavailableReason = 
  | "NOT_SETTLEABLE"
  | "GRADER_UNRELIABLE"
  | "VOIDED"
  | "SETTLED"
  | string & object;
```

Why a pick cannot be taken now: `NOT_SETTLEABLE` or `GRADER_UNRELIABLE` (XO cannot settle it),
`VOIDED` (voided by XO), `SETTLED` (already decided).
