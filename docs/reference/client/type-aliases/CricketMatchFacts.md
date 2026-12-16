# Type Alias: CricketMatchFacts

```ts
type CricketMatchFacts = object;
```

The latest facts of a cricket match: the teams, toss and venue, the lineups and each innings.
A field the scorer has not given yet is `null`; before the match starts, the lineups and the
innings are empty.

## Properties

### competition

```ts
competition: string | null;
```

The competition, such as `Big Bash League`.

***

### eventId

```ts
eventId: string;
```

XO's id for the match's event.

***

### format

```ts
format: string | null;
```

The format, such as `ODI` or `Test`.

***

### innings

```ts
innings: CricketInnings[];
```

The innings, in order.

***

### lineups

```ts
lineups: object;
```

Each team's players, by name.

#### away

```ts
away: string[];
```

#### home

```ts
home: string[];
```

***

### note

```ts
note: string | null;
```

The scorer's note, such as the result.

***

### playerImages

```ts
playerImages: Record<string, string>;
```

A player's name to a picture of them. A player without one is left out; empty when XO has none.

***

### playerOfMatch

```ts
playerOfMatch: string | null;
```

The player of the match, once named.

***

### round

```ts
round: string | null;
```

The round, such as `6th Match`.

***

### season

```ts
season: string | null;
```

The scorer's id for the season.

***

### startDate

```ts
startDate: string | null;
```

When the match starts, as an ISO 8601 time.

***

### status

```ts
status: string | null;
```

Where the match stands, as the scorer says: `NS` (not started), `1st Innings`, `Finished`...

***

### teams

```ts
teams: object;
```

The two teams.

#### away

```ts
away: CricketTeam;
```

#### home

```ts
home: CricketTeam;
```

***

### toss

```ts
toss: string | null;
```

Who won the toss, and what they chose.

***

### updatedAt

```ts
updatedAt: string;
```

When XO took this snapshot, as an ISO 8601 time.

***

### venue

```ts
venue: string | null;
```

The ground.
