# Type Alias: FetchPulseBoardError

```ts
type FetchPulseBoardError = 
  | UserInputError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError;
```

The error union of [PublicClient.fetchPulseBoard](../interfaces/PublicClient.md#fetchpulseboard).
