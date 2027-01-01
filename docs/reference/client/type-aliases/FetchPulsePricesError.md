# Type Alias: FetchPulsePricesError

```ts
type FetchPulsePricesError = 
  | UserInputError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError;
```

The error union of [PublicClient.fetchPulsePrices](../interfaces/PublicClient.md#fetchpulseprices).
