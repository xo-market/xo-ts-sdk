# Type Alias: StoryLegResult

```ts
type StoryLegResult = "pending" | "won" | "lost" | "void" | string & object;
```

The result of a leg: `pending` until its match is decided, `void` when it does not count.
