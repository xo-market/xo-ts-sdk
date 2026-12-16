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

A stake in USD, in whole cents, such as `'5'` or `2.5`, for the amounts. Leave it out for
the odds only.
