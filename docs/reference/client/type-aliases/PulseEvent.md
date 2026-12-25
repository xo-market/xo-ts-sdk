# Type Alias: PulseEvent

```ts
type PulseEvent = 
  | PulseRoundOpenedEvent
  | PulseRoundResolvedEvent;
```

An event of the `pulse` topic. At the end of a round, its `round_resolved` and the
`round_opened` of the next round arrive about a second later, in either order, and an event can
arrive twice: tell rounds apart by `round.slug`. When `round.outcomes` is `null`, read the round
again with `fetchPulseRound`: its tokens were not known yet.
