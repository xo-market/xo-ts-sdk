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

The story's page on the XO website (the environment's `appUrl`), or `null` for an
environment without one. On mainnet it is `null` for now: the page is not live there yet,
and the `shareId` identifies the shared story.
