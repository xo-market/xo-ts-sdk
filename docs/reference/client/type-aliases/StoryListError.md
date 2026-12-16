# Type Alias: StoryListError

```ts
type StoryListError = 
  | StoryReadError
  | PaginationLimitError;
```

The error union of the public Stories lists: a read's, and a cursor beyond the deepest page.
