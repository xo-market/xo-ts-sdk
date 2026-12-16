# Type Alias: CricketWicket

```ts
type CricketWicket = object;
```

A wicket of an innings: when it fell, and to whom.

## Properties

### batter

```ts
batter: string | null;
```

The name of the batter out.

***

### bowler

```ts
bowler: string | null;
```

The bowler's name.

***

### id

```ts
id: string;
```

The scorer's id for the wicket.

***

### over

```ts
over: string | null;
```

The over it fell in, such as `7.2`.

***

### score

```ts
score: string | null;
```

The innings' score when it fell, such as `62-1`.
