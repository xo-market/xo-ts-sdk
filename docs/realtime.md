# Real-time data

| Topic | Needs a key? | What it streams |
| --- | --- | --- |
| `market` | No | Order books, price changes and last trade prices |
| `activity` | No | Each new fill of one market |
| `user` | Yes | Your orders and trades in every market |
| `portfolio` | Yes | Your positions when they change |

For `user` and `portfolio`, use a client from `createSecureClient`.

## Stream an order book

<!-- snippet: docs/snippets/realtime.ts#realtime-book -->
```ts
const handle = await client.subscribe([
  { topic: 'market', markets: [conditionId] },
]);

for await (const event of handle) {
  if (event.type === 'book') {
    console.log(event.assetId, event.bids.at(-1), event.asks.at(-1));
    break;
  }
}

await handle.close();
```

Pass condition ids as `markets` or token ids as `assetIds`. A `book` event is the whole book
of one token, best price last, so replace your copy with each one.

An open stream keeps your process running after you leave the loop.
`client.closeSubscriptions()` closes every stream.

## Stream only the changes

By default, every placement or cancel sends a `price_change` and then a full `book` of each
outcome. Market makers and other high-volume readers can ask for the changes alone with
`deltasOnly: true`:

<!-- snippet: docs/snippets/realtime.ts#realtime-deltas -->
```ts
const handle = await client.subscribe([
  { topic: 'market', assetIds: [assetId], deltasOnly: true },
]);

let version: number | null = null;
let last: [number | null, number | null] = [null, null];

for await (const event of handle) {
  if (event.type === 'book') {
    if (version !== null && (event.lastUpdateId ?? 0) < version) {
      continue;
    }
    version = event.lastUpdateId;
    last = [null, null];
    console.log('book', event.bids.at(-1), event.asks.at(-1));
  } else if (event.type === 'price_change') {
    const { firstUpdateId, finalUpdateId, prevFinalUpdateId } = event;
    const sameChange =
      firstUpdateId !== null &&
      firstUpdateId === last[0] &&
      finalUpdateId === last[1];
    if (
      !sameChange &&
      version !== null &&
      finalUpdateId !== null &&
      finalUpdateId <= version
    ) {
      continue;
    }
    const follows =
      sameChange ||
      (firstUpdateId !== null &&
        (prevFinalUpdateId === version || prevFinalUpdateId === null));
    if (!follows) {
      const [book] = await client.fetchOrderBooks({ assetIds: [assetId] });
      version = book?.lastUpdateId ?? null;
      last = [null, null];
      continue;
    }
    version = finalUpdateId;
    last = [firstUpdateId, finalUpdateId];
    for (const change of event.priceChanges) {
      console.log(change.side, change.price, change.size);
    }
  }
}
```

A `book` still comes when the stream opens, after every reconnect, after every fill and after
the service fell behind; in between, you keep the book from the `price_change` events. Each
one carries the book versions it moves the market from and to (`prevFinalUpdateId`,
`firstUpdateId`, `finalUpdateId`), and each `book` the version it was read at
(`lastUpdateId`), so a missed change shows: read the book again when a change does not follow
the version you hold. The changes of one market that were waiting for you arrive in one event;
apply its entries in order. With `assetIds`, only the entries of those tokens are sent, and
`hash` is `null`.

Every `market` spec of one `subscribe` call shares one stream, so they must agree on
`deltasOnly`.

## Stream your orders and fills

<!-- snippet: docs/snippets/realtime.ts#realtime-orders -->
```ts
const handle = await client.subscribe([{ topic: 'user' }]);

for await (const event of handle) {
  if (event.type === 'order') {
    console.log(`order ${event.orderId}: ${event.kind}`);
  } else {
    console.log(`trade ${event.id}: ${event.status}`);
  }
}
```

An order's `kind` is `PLACEMENT`, `UPDATE` (a fill), `CANCELLATION` or `REJECTED`. A market
order that waits for liquidity arrives as a `PLACEMENT` with `status: 'WAITING'` and
`waitExpiresAt`, and its wait ends with an `UPDATE` (`reason: 'filled'`) or a `CANCELLATION`
(`reason`, such as `'wait_expired'`). A trade's `status` goes from `MATCHED` through `MINED` to
`CONFIRMED`, or to `FAILED` if the fill was undone.

Open one long-lived `user` stream per process and share it. Each takes one of your account's
WebSocket slots.

## Stream your positions

<!-- snippet: docs/snippets/realtime.ts#watch -->
```ts
const handle = await client.subscribe([{ topic: 'portfolio' }]);

for await (const event of handle) {
  console.log(`${event.positions.length} positions`);
}
```

Each event lists your positions in your first 100 markets.

## Stream a market's fills

<!-- snippet: docs/snippets/realtime.ts#realtime-activity -->
```ts
const handle = await client.subscribe([{ topic: 'activity', marketId }]);

for await (const event of handle) {
  for (const trade of event.trades) {
    console.log(`${trade.side} ${trade.size} @ ${trade.price}`);
  }
}
```

The `activity` topic takes the market's `id`, not its condition id.

## Catch up after a reconnect

A stream reconnects by itself but does not replay what it missed.

<!-- snippet: docs/snippets/realtime.ts#realtime-resync -->
```ts
const handle = await client.subscribe([
  { topic: 'market', assetIds },
  { topic: 'user' },
]);

const readAgain = async (topic?: SubscriptionTopic) => {
  if (topic !== 'user') {
    const books = await client.fetchOrderBooks({ assetIds });
    console.log(`read ${books.length} books again`);
  }
  if (topic !== 'market') {
    for await (const page of client.listOpenOrders()) {
      console.log(`read ${page.items.length} open orders again`);
    }
  }
};

handle.on('reconnected', ({ topic }) => {
  readAgain(topic).catch(console.error);
});
handle.on('error', (error) => {
  if (
    error.code === 'ws_events_dropped' ||
    error.code === 'subscription_overflow'
  ) {
    readAgain(error.topic).catch(console.error);
  }
});
```

After `'reconnected'` or `ws_events_dropped`, read that topic again: `fetchOrderBooks` for
`market`, `listOpenOrders` for `user`, `listPositions` for `portfolio`.
`subscription_overflow` means your loop fell behind, so read every topic. See [Errors](errors.md).

## Next steps

- [Place an order](place-orders.md)
- [Read your positions](positions.md)
- [Every event type](reference/client/type-aliases/SubscriptionEvent.md)
