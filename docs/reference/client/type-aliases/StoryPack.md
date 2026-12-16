# Type Alias: StoryPack

```ts
type StoryPack = object;
```

A ready-made story XO features: fixed picks, a fixed stake and boosted odds, for a few seats.

## Properties

### baseOdds

```ts
baseOdds: DecimalString;
```

The odds before the boost.

***

### boost

```ts
boost: DecimalString;
```

What the boost adds, as a fraction (`0.512` is 51.2%).

***

### capacity

```ts
capacity: number;
```

How many seats it has.

***

### endsAt

```ts
endsAt: string;
```

When it closes.

***

### firstKickoffAt

```ts
firstKickoffAt: string | null;
```

When the first of its matches starts.

***

### name

```ts
name: string;
```

The pack's name.

***

### odds

```ts
odds: DecimalString;
```

The odds every buyer gets.

***

### packId

```ts
packId: string;
```

The pack's id.

***

### payout

```ts
payout: DecimalString;
```

What a win pays, in USD.

***

### picks

```ts
picks: StoryPackPick[];
```

The picks.

***

### pricedAt

```ts
pricedAt: string;
```

When the indicative price was taken; quoting the pack decides.

***

### seatsLeft

```ts
seatsLeft: number;
```

How many are left.

***

### soldOutAt

```ts
soldOutAt: string | null;
```

When the last seat sold. `null` while one may come back.

***

### stake

```ts
stake: DecimalString;
```

The stake every buyer pays, in USD.

***

### startsAt

```ts
startsAt: string;
```

When the pack opens.
