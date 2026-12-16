# Type Alias: CricketInnings

```ts
type CricketInnings = object;
```

One innings.

## Properties

### batting

```ts
batting: CricketScorecardRow[];
```

The batters.

***

### bowling

```ts
bowling: CricketScorecardRow[];
```

The bowlers.

***

### extras

```ts
extras: CricketExtras | null;
```

The extras and the total. `null` until the scorer gives them.

***

### id

```ts
id: string;
```

The scorer's id for the innings.

***

### label

```ts
label: string;
```

The innings' name, such as `India 1st innings`.

***

### teamId

```ts
teamId: string | null;
```

The [CricketTeam.id](CricketTeam.md#id) of the batting team.

***

### wickets

```ts
wickets: CricketWicket[];
```

The fall of wickets.
