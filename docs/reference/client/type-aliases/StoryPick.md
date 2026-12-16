# Type Alias: StoryPick

```ts
type StoryPick = object;
```

A leg of a placed story.

## Properties

### away

```ts
away: StoryTeam | null;
```

The away team, when known.

***

### fixtureId

```ts
fixtureId: string;
```

The match.

***

### home

```ts
home: StoryTeam | null;
```

The home team, when known.

***

### key

```ts
key: string;
```

The pick's key.

***

### kickoffAt

```ts
kickoffAt: string;
```

When the match starts.

***

### label

```ts
label: string;
```

What the pick says.

***

### live

```ts
live: 
  | {
  away: number;
  home: number;
  minute: number | null;
  period: string;
}
  | null;
```

The running score while the match is played, on a shared story only: `minute` is `null`
when the feed gives none, `period` is the part of the match, such as `2nd half`.

***

### odds

```ts
odds: DecimalString;
```

The leg's odds when the story was placed.

***

### period

```ts
period: "full" | "first" | string & object;
```

`full` or `first` (the first half).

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
