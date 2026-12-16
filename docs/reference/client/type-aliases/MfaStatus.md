# Type Alias: MfaStatus

```ts
type MfaStatus = object;
```

Whether the account has multi-factor authentication on for its withdrawals.

## Properties

### enrolled

```ts
enrolled: boolean;
```

`true` when withdrawals need a code from the account's authenticator app.

***

### recoveryCodesRemaining

```ts
recoveryCodesRemaining: number;
```

How many unused recovery codes are left. 0 when MFA is off.
