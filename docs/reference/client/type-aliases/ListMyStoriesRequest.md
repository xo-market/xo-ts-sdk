# Type Alias: ListMyStoriesRequest

```ts
type ListMyStoriesRequest = object;
```

What [SecureClient.listMyStories](../interfaces/SecureClient.md#listmystories) takes.

## Properties

### pageSize?

```ts
pageSize?: number;
```

How many stories a page holds, from 1 to 200. 50 when left out.

***

### status?

```ts
status?: MyStoriesFilter;
```

`open`: being placed, live, or waiting for a refund; `settled`: the others; `all` when left
out.
