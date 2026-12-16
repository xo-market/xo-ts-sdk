# Type Alias: CricketScorecardRow

```ts
type CricketScorecardRow = object;
```

A batting or bowling row of an innings' scorecard. A figure not given is `null`.

## Properties

### balls

```ts
balls: string | null;
```

Balls faced.

***

### economy

```ts
economy: string | null;
```

Runs conceded per over.

***

### fours

```ts
fours: string | null;
```

Fours hit.

***

### maidens

```ts
maidens: string | null;
```

Maiden overs bowled.

***

### name

```ts
name: string;
```

The player's name.

***

### overs

```ts
overs: string | null;
```

Overs bowled.

***

### playerId

```ts
playerId: string;
```

The scorer's id for the player.

***

### runs

```ts
runs: string | null;
```

Runs scored (batting) or conceded (bowling).

***

### sixes

```ts
sixes: string | null;
```

Sixes hit.

***

### status

```ts
status: string | null;
```

How a batter stands, such as `not out`.

***

### strikeRate

```ts
strikeRate: string | null;
```

Runs per 100 balls faced.

***

### type

```ts
type: string | null;
```

`batting` or `bowling`, as the scorer says.

***

### wickets

```ts
wickets: string | null;
```

Wickets taken.
