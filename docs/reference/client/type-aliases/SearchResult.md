# Type Alias: SearchResult

```ts
type SearchResult = 
  | {
  event: SearchEvent;
  kind: "event";
  suggested: boolean;
}
  | {
  kind: "market";
  market: SearchMarket;
  suggested: boolean;
}
  | {
  conviction: SearchConviction;
  kind: "conviction";
  suggested: boolean;
}
  | {
  kind: "profile";
  profile: SearchProfile;
  suggested: boolean;
};
```

One result of a search. `suggested` is `true` when the section matched nothing and this
result is one of the closest live ones, offered instead.
