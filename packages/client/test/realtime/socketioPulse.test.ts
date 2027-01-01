import { afterEach, describe, expect, test, vi } from 'vitest';
import { UserInputError } from '../../src/core/errors';
import { PULSE_FEED, pulseRoundFixture } from '../helpers/mockBackendData';
import {
  caught,
  cleanupSockets,
  fakeSession,
  nthSubscribe,
  rig,
  watch,
} from '../helpers/socketRig';
import { settle, waitUntil } from '../helpers/wsServer';

// The backend's pulse topics on the default Socket.IO namespace, against the in-process server of
// test/helpers/socketBackend.ts. No live endpoint.

vi.setConfig({ testTimeout: 15_000 });

afterEach(cleanupSockets);

const SLUG = 'btc-updown-5m';
const ROUND = { seriesSlug: SLUG, round: pulseRoundFixture(5) };
const PRICE = {
  feedId: PULSE_FEED,
  method: 'spot',
  ts: '2026-10-18T00:00:00.000Z',
  value: '49634.451367690740432896',
};

describe('pulseRoundsChannel', () => {
  test('every series: one board subscribe right after the ack, and both events, typed by name', async () => {
    const r = await rig({ session: 'none', strict: true });
    const log = watch(r.rt.pulseRoundsChannel());
    const conn = await r.backend.accept('/');
    const { payload, at } = await nthSubscribe(conn);
    expect(payload).toEqual({ topic: 'pulse.board' });
    // No second of waiting, as the other namespaces need: the ack says it is ready.
    expect(at - conn.connectedAt).toBeLessThan(900);
    conn.socket.emit('pulse.round.opened', ROUND);
    conn.socket.emit('pulse.round.resolved', ROUND);
    await waitUntil(() => log.events.length === 2, 'both events');
    expect(log.events).toEqual([
      { type: 'pulse.round.opened', ...ROUND },
      { type: 'pulse.round.resolved', ...ROUND },
    ]);
    expect(log.errors).toEqual([]);
  });

  test('a key is never sent, even when the session holds one: the data is public', async () => {
    const fake = fakeSession({ held: true });
    const r = await rig({ session: fake });
    watch(r.rt.pulseRoundsChannel());
    const conn = await r.backend.accept('/');
    await nthSubscribe(conn);
    expect(conn.handshake.auth).toEqual({});
    expect(fake.ensureBackend).not.toHaveBeenCalled();
  });

  test('several series share one connection, each subscribed once', async () => {
    const r = await rig({ session: 'none' });
    watch(
      r.rt.pulseRoundsChannel({ seriesSlugs: [SLUG, 'eth-updown-15m', SLUG] }),
    );
    const conn = await r.backend.accept('/');
    await nthSubscribe(conn, 2);
    await settle();
    expect(conn.subscribes()).toEqual([
      { topic: 'pulse.series', seriesSlug: SLUG },
      { topic: 'pulse.series', seriesSlug: 'eth-updown-15m' },
    ]);
    expect(r.backend.connections).toHaveLength(1);
  });

  test('after a drop: every series is subscribed again, then reconnected', async () => {
    const r = await rig({ session: 'none' });
    const log = watch(
      r.rt.pulseRoundsChannel({ seriesSlugs: [SLUG, 'eth-updown-15m'] }),
    );
    const first = await r.backend.accept('/');
    await nthSubscribe(first, 2);
    await settle();
    first.drop();
    const second = await r.backend.accept('/');
    await waitUntil(() => log.reconnected === 1, 'reconnected');
    expect(second.subscribes()).toEqual(first.subscribes());
    second.socket.emit('pulse.round.opened', ROUND);
    await waitUntil(() => log.events.length === 1, 'the event');
    expect(log.order).toEqual(['reconnected', 'pulse.round.opened']);
  });

  test('an event is no answer: reconnected waits for the last acknowledgement', async () => {
    const r = await rig({ session: 'none' });
    const log = watch(
      r.rt.pulseRoundsChannel({ seriesSlugs: [SLUG, 'eth-updown-15m'] }),
    );
    const first = await r.backend.accept('/');
    await nthSubscribe(first, 2);
    await settle();
    let release: (() => void) | undefined;
    r.backend.onPulseSubscribe = (conn, payload, ack) => {
      if ((payload as { seriesSlug: string }).seriesSlug === SLUG) {
        conn.socket.emit('pulse.round.opened', ROUND);
        return 'default';
      }
      release = () => ack?.({ ok: true });
      return 'handled';
    };
    first.drop();
    await waitUntil(() => log.events.length === 1, 'the event');
    await waitUntil(() => release !== undefined, 'the second subscribe');
    await settle();
    expect(log.reconnected).toBe(0);
    release?.();
    await waitUntil(() => log.reconnected === 1, 'reconnected');
  });

  test('refused subscribes: reported, tried again, and closed for good the third time', async () => {
    const r = await rig({ session: 'none' });
    r.backend.onPulseSubscribe = (_conn, _payload, ack) => {
      ack?.({ ok: false, error: 'Invalid subscription request' });
      return 'handled';
    };
    const log = watch(
      r.rt.pulseRoundsChannel({ seriesSlugs: [SLUG, 'eth-updown-15m'] }),
    );
    await waitUntil(() => log.closed === 1, 'the end', 6_000);
    expect(log.errors.map((error) => error.code)).toEqual([
      'ws_subscribe_failed',
      'ws_subscribe_failed',
      'ws_subscribe_unrecoverable',
    ]);
    expect(r.backend.connections).toHaveLength(3);
  });

  test('an event that does not fit is dropped and reported, and the stream goes on', async () => {
    const r = await rig({ session: 'none' });
    const log = watch(r.rt.pulseRoundsChannel());
    const conn = await r.backend.accept('/');
    await nthSubscribe(conn);
    conn.socket.emit('pulse.round.opened', { seriesSlug: SLUG, round: null });
    conn.socket.emit('pulse.round.opened', ROUND);
    await waitUntil(() => log.events.length === 1, 'the good event');
    expect(log.errors.map((error) => error.code)).toEqual(['ws_frame_invalid']);
  });

  test.each([
    ['an empty list', { seriesSlugs: [] }],
    ['a slug that is not one', { seriesSlugs: ['BTC 5m'] }],
    ['a slug that is no text', { seriesSlugs: [7] }],
    ['an unknown option', { series: [SLUG] }],
  ])('%s is refused at once', async (_name, options) => {
    const r = await rig({ session: 'none' });
    const error = await caught(() => r.rt.pulseRoundsChannel(options as never));
    expect(error).toBeInstanceOf(UserInputError);
    await settle();
    expect(r.backend.connections).toHaveLength(0);
  });
});

describe('pulsePricesChannel', () => {
  test('one subscribe per feed and method, on one connection', async () => {
    const r = await rig({ session: 'none', strict: true });
    const feeds = [
      { feedId: PULSE_FEED, method: 'spot' },
      { feedId: 'crypto.eth.usd', method: 'twap_60s' },
    ] as const;
    const log = watch(r.rt.pulsePricesChannel({ feeds }));
    const conn = await r.backend.accept('/');
    await nthSubscribe(conn, 2);
    expect(conn.subscribes()).toEqual(
      feeds.map((feed) => ({ topic: 'feed_prices', ...feed })),
    );
    conn.socket.emit('feed_prices', PRICE);
    await waitUntil(() => log.events.length === 1, 'the price');
    expect(log.events).toEqual([{ type: 'feed_prices', ...PRICE }]);
    expect(log.errors).toEqual([]);
  });

  test.each([
    ['no feed', { feeds: [] }],
    ['a feed that is no id', { feeds: [{ feedId: 'btc', method: 'spot' }] }],
    ['no method', { feeds: [{ feedId: PULSE_FEED }] }],
    ['a method that is none', { feeds: [{ feedId: PULSE_FEED, method: 'x' }] }],
  ])('%s is refused at once', async (_name, options) => {
    const r = await rig({ session: 'none' });
    const error = await caught(() => r.rt.pulsePricesChannel(options as never));
    expect(error).toBeInstanceOf(UserInputError);
    await settle();
    expect(r.backend.connections).toHaveLength(0);
  });
});
