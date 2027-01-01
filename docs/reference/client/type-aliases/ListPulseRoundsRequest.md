# Type Alias: ListPulseRoundsRequest

```ts
type ListPulseRoundsRequest = object;
```

What [PublicClient.listPulseRounds](../interfaces/PublicClient.md#listpulserounds) takes.

## Properties

### pageSize?

```ts
pageSize?: number;
```

How many rounds a page holds, from 1 to 200. 50 when it is left out.

***

### seriesSlug

```ts
seriesSlug: string;
```

The URL name of the series whose rounds to list, such as `btc-updown-5m`.

***

### startAfter?

```ts
startAfter?: Date;
```

Only rounds that start at this time or later. When it is left out, a day before
`startBefore`, or a day ago if `startBefore` is in the future or left out.

***

### startBefore?

```ts
startBefore?: Date;
```

Only rounds that start before this time, at most 31 days after `startAfter`. A day from now
when it is left out, so a `startAfter` more than 30 days ago needs it.

***

### status?

```ts
status?: 
  | "scheduled"
  | "active"
  | "closed"
  | "resolved"
  | "delayed"
  | "voided"
  | readonly ("scheduled" | "active" | "closed" | "resolved" | "delayed" | "voided")[];
```

Only rounds in this stage, or in one of these stages. Every stage when it is left out.
