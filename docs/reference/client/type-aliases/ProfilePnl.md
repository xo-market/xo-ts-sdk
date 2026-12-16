# Type Alias: ProfilePnl

```ts
type ProfilePnl = object;
```

The profit and loss of a public profile.

## Properties

### hidden

```ts
hidden: boolean;
```

`true` when the profile is private: `pnl` is then `null`. Only the owner's signed-in web
session sees a private profile, so the SDK never does.

***

### pnl

```ts
pnl: AccountPnl | null;
```

The user's profit and loss, or `null` when `hidden`.
