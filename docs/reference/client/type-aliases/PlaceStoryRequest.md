# Type Alias: PlaceStoryRequest

```ts
type PlaceStoryRequest = object & (
  | {
  legs: StoryLeg[];
}
  | {
  packId: string;
});
```

What [SecureClient.placeStory](../interfaces/SecureClient.md#placestory) takes: a stake, and either the legs or a featured pack.

## Type Declaration

### stake

```ts
stake: string | number;
```

The stake in USD, in whole cents, such as `'5'` or `2.5`.
