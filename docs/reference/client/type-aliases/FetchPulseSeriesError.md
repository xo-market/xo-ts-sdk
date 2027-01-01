# Type Alias: FetchPulseSeriesError

```ts
type FetchPulseSeriesError = 
  | UserInputError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError;
```

The error union of [PublicClient.fetchPulseSeries](../interfaces/PublicClient.md#fetchpulseseries).
