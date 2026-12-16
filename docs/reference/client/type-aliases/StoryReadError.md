# Type Alias: StoryReadError

```ts
type StoryReadError = 
  | UserInputError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError;
```

The error union of the public Stories reads that read one answer.
