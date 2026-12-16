# Type Alias: StoryWinLeg

```ts
type StoryWinLeg = object;
```

A leg of a winning story.

## Properties

### asset

```ts
asset: string | null;
```

The coin of a `crypto` leg, such as `BTC`.

***

### away

```ts
away: StoryTeam | null;
```

The away team.

***

### fixtureName

```ts
fixtureName: string | null;
```

The match, such as `Arsenal v Real Madrid CF`. `null` on older legs.

***

### home

```ts
home: StoryTeam | null;
```

The home team.

***

### label

```ts
label: string;
```

What the pick said.

***

### result

```ts
result: StoryLegResult;
```

The leg's result.

***

### score

```ts
score: StoryScore | null;
```

The final score, once the match is graded.

***

### sport

```ts
sport: StorySport;
```

The sport, or `crypto`.
