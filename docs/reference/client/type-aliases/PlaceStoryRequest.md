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

The stake in USD, with no fraction of a cent, such as `'5'`, `2.5` or the `minStake` of
[PublicClient.fetchStoryLimits](../interfaces/PublicClient.md#fetchstorylimits) (`'1.000000'`).
