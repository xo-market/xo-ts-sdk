# Type Alias: BridgeReadError

```ts
type BridgeReadError = 
  | UserInputError
  | AuthRequiredError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError
  | XoError;
```

The errors of the deposit and withdrawal reads.
