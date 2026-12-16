# Type Alias: PlaceStoryError

```ts
type PlaceStoryError = 
  | AccountReadError
  | SigningError
  | XoError;
```

The error union of [SecureClient.placeStory](../interfaces/SecureClient.md#placestory): those of a read, the signer's
(`SigningError`), and a plain [XoError](../classes/XoError.md) for `story_quote_expired`, `story_not_placed`,
`story_pending`, `nonce_unavailable`, `story_token_unavailable` and `client_closed`. An error
says `mayHaveLanded: true` when the story may have been placed; it carries `quoteId` once a
quote was made.
