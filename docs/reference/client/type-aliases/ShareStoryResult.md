# Type Alias: ShareStoryResult

```ts
type ShareStoryResult = object;
```

What [SecureClient.shareStory](../interfaces/SecureClient.md#sharestory) answers.

## Properties

### shareId

```ts
shareId: string;
```

The share id: 10 letters and digits, the same on every call.

***

### url

```ts
url: string | null;
```

The story's page on the XO website, from the environment's web address (`siweUri`), or
`null` when it has none that makes a link.
