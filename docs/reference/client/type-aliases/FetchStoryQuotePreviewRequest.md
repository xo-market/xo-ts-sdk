# Type Alias: FetchStoryQuotePreviewRequest

```ts
type FetchStoryQuotePreviewRequest = object;
```

What [PublicClient.fetchStoryQuotePreview](../interfaces/PublicClient.md#fetchstoryquotepreview) takes.

## Properties

### legs

```ts
legs: StoryLeg[];
```

The picks so far, at least one.

***

### stake?

```ts
stake?: string | number;
```

A stake in USD, with no fraction of a cent, such as `'5'`, `2.5` or the `minStake` of
[PublicClient.fetchStoryLimits](../interfaces/PublicClient.md#fetchstorylimits) (`'1.000000'`), for the amounts. Leave it out for the
odds only.
