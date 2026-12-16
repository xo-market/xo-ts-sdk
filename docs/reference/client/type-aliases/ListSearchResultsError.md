# Type Alias: ListSearchResultsError

```ts
type ListSearchResultsError = 
  | UserInputError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError
  | PaginationLimitError;
```

The error union of [PublicClient.listSearchResults](../interfaces/PublicClient.md#listsearchresults).
