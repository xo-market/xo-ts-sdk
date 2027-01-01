// Code that docs/realtime.md quotes: type-checked, never run.

import type {
  PublicClient,
  SecureClient,
  SubscriptionTopic,
} from '@xomarket/client';

export async function watchBook(client: PublicClient, conditionId: string) {
  // #region realtime-book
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
  // #endregion realtime-book
}

export async function keepBookFromDeltas(
  client: PublicClient,
  assetId: string,
) {
  // #region realtime-deltas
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
  // #endregion realtime-deltas
}

export async function watchOrders(client: SecureClient) {
  // #region realtime-orders
  const handle = await client.subscribe([{ topic: 'user' }]);

  for await (const event of handle) {
    if (event.type === 'order') {
      console.log(`order ${event.orderId}: ${event.kind}`);
    } else {
      console.log(`trade ${event.id}: ${event.status}`);
    }
  }
  // #endregion realtime-orders
}

export async function watchPortfolio(client: SecureClient) {
  // #region watch
  const handle = await client.subscribe([{ topic: 'portfolio' }]);

  for await (const event of handle) {
    console.log(`${event.positions.length} positions`);
  }
  // #endregion watch
}

export async function watchFills(client: PublicClient, marketId: string) {
  // #region realtime-activity
  const handle = await client.subscribe([{ topic: 'activity', marketId }]);

  for await (const event of handle) {
    for (const trade of event.trades) {
      console.log(`${trade.side} ${trade.size} @ ${trade.price}`);
    }
  }
  // #endregion realtime-activity
}

export async function liveWithResync(client: SecureClient, assetIds: string[]) {
  // #region realtime-resync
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
  // #endregion realtime-resync
  return handle;
}
