# Type Alias: ListSearchResultsRequest

```ts
type ListSearchResultsRequest = object;
```

What [PublicClient.listSearchResults](../interfaces/PublicClient.md#listsearchresults) takes.

## Properties

### pageSize?

```ts
pageSize?: number;
```

How many results of each section a page holds, from 1 to 50. 12 when left out.

***

### query

```ts
query: string;
```

The text to look for: 2 to 100 characters once trimmed and without one leading `@`.
Case does not matter.

***

### sections?

```ts
sections?: SearchSection[];
```

The parts to search, each once. All three when left out.
