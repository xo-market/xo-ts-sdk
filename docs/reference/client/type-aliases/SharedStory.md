# Type Alias: SharedStory

```ts
type SharedStory = object;
```

A story its owner shared by link, as anyone with the link sees it.

## Properties

### baseOdds

```ts
baseOdds: DecimalString | null;
```

The odds before a boost; `null` without one.

***

### boost

```ts
boost: DecimalString | null;
```

What a boost added, as a fraction; `null` without one.

***

### createdAt

```ts
createdAt: string;
```

When it was placed.

***

### legs

```ts
legs: StoryPick[];
```

Its legs.

***

### odds

```ts
odds: DecimalString;
```

The odds it was placed at.

***

### packName

```ts
packName: string | null;
```

The pack it was bought from.

***

### payout

```ts
payout: DecimalString;
```

What a win pays, in USD.

***

### proposed

```ts
proposed: boolean;
```

`true` while its outcome is proposed and waits to be confirmed.

***

### resolvedAt

```ts
resolvedAt: string | null;
```

When it was decided.

***

### shareId

```ts
shareId: string;
```

The id of the link.

***

### stake

```ts
stake: DecimalString;
```

The stake, in USD.

***

### status

```ts
status: StoryStatus;
```

Where the story stands.
