# Type Alias: FetchPulseRoundError

```ts
type FetchPulseRoundError = 
  | UserInputError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError;
```

The error union of [PublicClient.fetchPulseRound](../interfaces/PublicClient.md#fetchpulseround).
