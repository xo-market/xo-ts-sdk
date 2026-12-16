# Type Alias: StoryLimits

```ts
type StoryLimits = object;
```

What a story must keep to, as XO sets it now. Placing a story checks them again.

## Properties

### closeLeadMinutes

```ts
closeLeadMinutes: number;
```

How many minutes before kick-off the picks on a match close.

***

### maxLegs

```ts
maxLegs: number;
```

The most legs a story holds.

***

### maxOdds

```ts
maxOdds: DecimalString;
```

The highest odds: a story's odds are capped there.

***

### maxPayout

```ts
maxPayout: DecimalString;
```

The largest payout of one story, in USD.

***

### maxStake

```ts
maxStake: DecimalString;
```

The largest stake, in USD.

***

### minLegs

```ts
minLegs: number;
```

The fewest legs a story holds.

***

### minOdds

```ts
minOdds: DecimalString;
```

The lowest odds a story is offered at; one priced lower is declined.

***

### minStake

```ts
minStake: DecimalString;
```

The smallest stake, in USD.

***

### sameMatchSports

```ts
sameMatchSports: StorySport[];
```

The sports whose matches take several legs of one story; on the others, one leg per match.

***

### windowDays

```ts
windowDays: number;
```

How many days ahead matches are listed.
