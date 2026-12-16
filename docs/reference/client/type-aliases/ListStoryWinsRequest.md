# Type Alias: ListStoryWinsRequest

```ts
type ListStoryWinsRequest = object;
```

What [PublicClient.listStoryWins](../interfaces/PublicClient.md#liststorywins) takes.

## Properties

### pageSize?

```ts
pageSize?: number;
```

How many wins a page holds, from 1 to 50. 20 when left out.

***

### period?

```ts
period?: StoryWinsPeriod;
```

How far back to look. `week` when left out.

***

### sort?

```ts
sort?: StoryWinsSort;
```

How to rank. `multiplier` when left out.
