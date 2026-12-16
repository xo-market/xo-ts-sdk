# Type Alias: FetchCricketMatchFactsError

```ts
type FetchCricketMatchFactsError = 
  | UserInputError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError;
```

The error union of [PublicClient.fetchCricketMatchFacts](../interfaces/PublicClient.md#fetchcricketmatchfacts).
