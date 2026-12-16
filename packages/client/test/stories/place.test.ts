import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import {
  type Address,
  decodeFunctionData,
  encodeAbiParameters,
  encodeFunctionResult,
  getAddress,
  type Hex,
  recoverTypedDataAddress,
} from 'viem';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  test,
  vi,
} from 'vitest';
import type { ChainReader } from '../../src/account/chain';
import type { PlaceStoryRequest } from '../../src/actions/stories';
import {
  fetchStoryLimits,
  placeStory,
  shareStory,
} from '../../src/actions/stories';
import type { SecureParts } from '../../src/clients/context';
import { Clock } from '../../src/core/clock';
import { production } from '../../src/core/env';
import { UserInputError, XoError } from '../../src/core/errors';
import { orderDomain, orderTypedData } from '../../src/signing/order';
import { toStoryQuote } from '../../src/stories/map';
import { MARKET_MANAGER_ABI } from '../../src/stories/place';
import type { TradingIdentity } from '../../src/wallet/identity';
import { type ActionRigOptions, actionRig, NOW_MS } from '../helpers/actionRig';
import { caught, env } from '../helpers/dataRig';
import { currentUserFixture } from '../helpers/mockAccountData';
import { BASE, routing } from '../helpers/mockBackendData';
import { keySigner } from '../helpers/signers';
import {
  placedAnswer,
  quotedAnswer,
  STORY_QUOTE_ID,
  STORY_SHARE_ID,
  storyQuoteCreatedAnswer,
} from '../helpers/storiesFixtures';

// Placing a story: one quote, one signature, one accept, never sent twice. The backend is msw;
// the chain is a fake reader that answers `computeNextMarketIds` and the exchange nonce.

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

/** A synthetic owner key, and a synthetic smart wallet it owns. */
const OWNER_KEY: Hex = `0x${'4b'.repeat(32)}`;
const signer = keySigner(OWNER_KEY);
const SMART_WALLET: Address = getAddress(`0x${'5a'.repeat(20)}`);

const smartWallet: TradingIdentity = Object.freeze({
  type: 'smart_wallet',
  owner: signer.address,
  address: SMART_WALLET,
  signatureType: 3,
  index: 0n,
});
const eoa: TradingIdentity = Object.freeze({
  type: 'eoa',
  owner: signer.address,
  address: signer.address,
  signatureType: 0,
});

/** What `computeNextMarketIds` answers: the Yes and No token ids of the next market. */
const NEXT_YES = 0x1234_5678_9abc_def0n;
const NEXT_NO = NEXT_YES + 1n;
const EXCHANGE_NONCE = 7n;
const PACK_ID = '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b';
const LEGS = [
  { fixtureId: '2026121668E8BF2E', key: 'full:result:home' },
  { fixtureId: '2026121669F0BE8A', key: 'full:result:home' },
];

interface ChainCall {
  to: string;
  name: string;
  args: readonly unknown[];
}

/** A chain reader that answers the market manager and the exchange nonce, and logs each call. */
function fakeChain(): { reader: ChainReader; calls: ChainCall[] } {
  const calls: ChainCall[] = [];
  const reader = {
    async readContract({ to, data }: { to: Address; data: Hex }) {
      const target = to.toLowerCase();
      if (target === env.contracts.clobMarketManager.toLowerCase()) {
        const call = decodeFunctionData({ abi: MARKET_MANAGER_ABI, data });
        calls.push({ to: target, name: call.functionName, args: call.args });
        return encodeFunctionResult({
          abi: MARKET_MANAGER_ABI,
          functionName: 'computeNextMarketIds',
          result: [
            `0x${'01'.repeat(32)}`,
            `0x${'02'.repeat(32)}`,
            NEXT_YES,
            NEXT_NO,
          ],
        });
      }
      if (target === env.contracts.ctfExchange.toLowerCase()) {
        calls.push({ to: target, name: 'nonces', args: [data] });
        return encodeAbiParameters([{ type: 'uint128' }], [EXCHANGE_NONCE]);
      }
      throw new Error(`unexpected read of ${to}`);
    },
  };
  return { reader: reader as unknown as ChainReader, calls };
}

interface PlaceFake {
  /** The body of every accept, in order. */
  accepts: Record<string, unknown>[];
  /** The body of every quote request, in order, with its path. */
  quotes: { path: string; body: unknown }[];
  /** The number of quote reads. */
  reads: number;
  /** The answer of the accept. Defaults to a 201 with the service's ledger fields. */
  accept: () => Promise<Response> | Response;
  /** The answer of the n-th quote read (0-based). Defaults to the placed quote. */
  read: (n: number) => Response | Promise<Response> | object;
  /** The answer of `POST /stories/quotes`. */
  quote: () => object;
  /** The wallet `/users/me` names. */
  wallet: string;
}

function rig(
  identity: TradingIdentity = smartWallet,
  o: ActionRigOptions = {},
) {
  const r = actionRig(server, { session: true, ...o });
  const chain = fakeChain();
  const fake: PlaceFake = {
    accepts: [],
    quotes: [],
    reads: 0,
    accept: () =>
      HttpResponse.json(
        { state: 'ACTIVE', quoteId: STORY_QUOTE_ID },
        { status: 201 },
      ),
    read: () => placedAnswer(),
    quote: () => ({ ...storyQuoteCreatedAnswer(), wallet: identity.address }),
    wallet: identity.address,
  };
  const { record } = routing(r.backend);
  server.use(
    http.get(`${BASE}/users/me`, ({ request }) => {
      record(request);
      return HttpResponse.json({
        ...currentUserFixture(),
        walletPublicKey: fake.wallet,
      } as never);
    }),
    http.post(`${BASE}/stories/quotes`, async ({ request }) => {
      record(request);
      fake.quotes.push({
        path: new URL(request.url).pathname,
        body: await request.json(),
      });
      return HttpResponse.json(fake.quote() as never);
    }),
    http.post(`${BASE}/stories/packs/:id/quotes`, async ({ request }) => {
      record(request);
      fake.quotes.push({
        path: new URL(request.url).pathname,
        body: await request.json(),
      });
      return HttpResponse.json({ ...fake.quote(), packId: PACK_ID } as never);
    }),
    http.post(`${BASE}/stories/quotes/:id/accept`, async ({ request }) => {
      record(request);
      fake.accepts.push((await request.json()) as Record<string, unknown>);
      return fake.accept();
    }),
    http.get(`${BASE}/stories/quotes/:id`, ({ request }) => {
      record(request);
      const answer = fake.read(fake.reads);
      fake.reads += 1;
      return answer instanceof Response || answer instanceof Promise
        ? answer
        : HttpResponse.json(answer as never);
    }),
  );
  const secure = {
    session: r.session,
    signer,
    identity,
    assertOpen: () => {},
  } as unknown as SecureParts;
  const ctx = { ...r.ctx, chain: chain.reader, secure };
  return { ...r, ctx, chain, fake };
}

/** The "METHOD /path" of every request the backend saw. */
const calls = (r: ReturnType<typeof rig>): string[] =>
  r.backend.requests.map((request) => `${request.method} ${request.path}`);

/** The placed quote's answer with the story still being placed. */
function pendingAnswer(): object {
  const placed = placedAnswer();
  return {
    ...placed,
    state: 'MATCHING',
    story: { ...placed.story, state: 'MATCHING', status: 'pending' },
  };
}

/**
 * The transport's timeouts on the fake clock: `AbortSignal.timeout` runs on real time, so it is
 * replaced by a signal that a faked `setTimeout` aborts. Returns the timeouts asked for.
 */
function fakeRequestTimeouts(): number[] {
  const asked: number[] = [];
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms: number) => {
    asked.push(ms);
    const controller = new AbortController();
    setTimeout(
      () => controller.abort(new DOMException('timed out', 'TimeoutError')),
      ms,
    );
    return controller.signal;
  });
  return asked;
}

const QUOTE_PATH = '/api/stories/quotes';
const ACCEPT_PATH = `/api/stories/quotes/${STORY_QUOTE_ID}/accept`;
const READ_PATH = `/api/stories/quotes/${STORY_QUOTE_ID}`;
const request: PlaceStoryRequest = { stake: 5, legs: LEGS };
const placedStory = () => {
  const quote = toStoryQuote(placedAnswer());
  if (quote.story === null) throw new Error('the fixture is placed');
  return quote.story;
};

describe('placeStory', () => {
  test('placeStory: quote, sign, accept — 201 returns the story', async () => {
    const r = rig();
    const result = await placeStory(r.ctx, request);

    expect(result).toEqual({ placed: true, story: placedStory() });
    expect(calls(r)).toEqual([
      'GET /api/users/me',
      `POST ${QUOTE_PATH}`,
      `POST ${ACCEPT_PATH}`,
      `GET ${READ_PATH}`,
    ]);
    expect(r.fake.quotes).toEqual([
      { path: QUOTE_PATH, body: { stake: '5', legs: LEGS } },
    ]);

    // The token is the next market's Yes token for (wallet, USDC, salt = quote id).
    const predicted = r.chain.calls.find(
      (call) => call.name === 'computeNextMarketIds',
    );
    expect(predicted?.args).toEqual([
      SMART_WALLET,
      getAddress(env.contracts.usdc),
      STORY_QUOTE_ID,
    ]);

    expect(r.fake.accepts).toHaveLength(1);
    const { order, ...rest } = r.fake.accepts[0] as {
      order: Record<string, unknown>;
    };
    expect(rest).toEqual({});
    expect(order).toMatchObject({
      maker: SMART_WALLET,
      signer: SMART_WALLET,
      beneficiary: '0x0000000000000000000000000000000000000000',
      tokenId: NEXT_YES.toString(),
      makerAmount: '4999860',
      takerAmount: '12690000',
      nonce: EXCHANGE_NONCE.toString(),
      identifier: `0x${'00'.repeat(16)}`,
      metadata: `0x${'00'.repeat(32)}`,
      side: 'BUY',
      signatureType: 3,
    });
    // Valid for 600 s from the server's time, well past the service's 360 s minimum.
    expect(Number(order.expiration)).toBe(Math.floor(r.clock.nowSec()) + 600);
    // A smart wallet signs with its owner's key, wrapped for ERC-1271: 0x00 and 65 bytes.
    expect(order.signature).toMatch(/^0x00[0-9a-f]{130}$/);
  });

  test('placeStory: 409 REQUOTE is a refusal value with the new price, nothing re-signed', async () => {
    const r = rig();
    let signatures = 0;
    const counting = {
      ...signer,
      signTypedData: (td: Parameters<typeof signer.signTypedData>[0]) => {
        signatures += 1;
        return signer.signTypedData(td);
      },
    };
    const ctx = { ...r.ctx, secure: { ...r.ctx.secure, signer: counting } };
    r.fake.accept = () =>
      HttpResponse.json(
        {
          error: {
            code: 'REQUOTE',
            message: 'The price moved. Confirm the new odds.',
            quote: {
              ...storyQuoteCreatedAnswer(),
              price: '0.412',
              priceTicks: 412,
              expiresAt: '2026-10-18T00:00:21.000Z',
            },
          },
        },
        { status: 409 },
      );

    const result = await placeStory(ctx as typeof r.ctx, request);

    expect(result).toEqual({
      placed: false,
      reason: 'requote',
      price: '0.412',
      expiresAt: '2026-10-18T00:00:21.000Z',
      quoteId: STORY_QUOTE_ID,
    });
    expect(r.fake.accepts).toHaveLength(1);
    expect(signatures).toBe(1);
    expect(r.fake.reads).toBe(0);
  });

  test("placeStory: a pack's 409 REQUOTE with a new quote id is a requote value with the new id", async () => {
    const r = rig();
    let signatures = 0;
    const counting = {
      ...signer,
      signTypedData: (td: Parameters<typeof signer.signTypedData>[0]) => {
        signatures += 1;
        return signer.signTypedData(td);
      },
    };
    const ctx = { ...r.ctx, secure: { ...r.ctx.secure, signer: counting } };
    const NEW_QUOTE_ID = `0x${'9e'.repeat(32)}`;
    r.fake.accept = () =>
      HttpResponse.json(
        {
          error: {
            code: 'REQUOTE',
            message: 'The boost on this pack changed. Confirm the new odds.',
            quote: {
              ...storyQuoteCreatedAnswer(),
              quoteId: NEW_QUOTE_ID,
              price: '0.401',
              priceTicks: 401,
              expiresAt: '2026-10-18T00:00:21.000Z',
            },
          },
        },
        { status: 409 },
      );

    const result = await placeStory(ctx as typeof r.ctx, {
      stake: '5',
      packId: PACK_ID,
    });

    expect(result).toEqual({
      placed: false,
      reason: 'requote',
      price: '0.401',
      expiresAt: '2026-10-18T00:00:21.000Z',
      quoteId: NEW_QUOTE_ID,
    });
    expect(r.fake.accepts).toHaveLength(1);
    expect(signatures).toBe(1);
    expect(r.fake.reads).toBe(0);
  });

  test('placeStory: a 409 REQUOTE whose quote cannot be read is thrown, not a value', async () => {
    const r = rig();
    r.fake.accept = () =>
      HttpResponse.json(
        {
          error: {
            code: 'REQUOTE',
            message: 'The price moved. Confirm the new odds.',
            quote: { quoteId: 'not-a-quote-id', price: '0.4' },
          },
        },
        { status: 409 },
      );

    const error = (await caught(() => placeStory(r.ctx, request))) as XoError;

    expect(error.code).toBe('REQUOTE');
    expect(error.mayHaveLanded).toBe(false);
    expect(error.quoteId).toBe(STORY_QUOTE_ID);
    expect(r.fake.accepts).toHaveLength(1);
  });

  test('placeStory: 202 polls the quote until placed, accept sent once', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const r = rig();
    r.fake.accept = () =>
      HttpResponse.json(
        { state: 'MATCHING', pendingReason: 'still settling' },
        { status: 202 },
      );
    r.fake.read = (n) => (n < 2 ? pendingAnswer() : placedAnswer());

    const placing = placeStory(r.ctx, request);
    await vi.advanceTimersByTimeAsync(10_000);
    const result = await placing;

    expect(result).toEqual({ placed: true, story: placedStory() });
    expect(r.fake.accepts).toHaveLength(1);
    expect(r.fake.reads).toBe(3);
  });

  test('placeStory: an accept timeout polls; still pending → mayHaveLanded with quoteId', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const timeouts = fakeRequestTimeouts();
    const r = rig(smartWallet, { maxRetries: 3 });
    // Never answers: the accept's own timeout ends it.
    r.fake.accept = () => new Promise<Response>(() => {});
    r.fake.read = () => quotedAnswer();

    const placing = caught(() => placeStory(r.ctx, request));
    await vi.advanceTimersByTimeAsync(200_000);
    const error = (await placing) as XoError;

    expect(error).toBeInstanceOf(XoError);
    expect(error.code).toBe('story_pending');
    expect(error.mayHaveLanded).toBe(true);
    expect(error.quoteId).toBe(STORY_QUOTE_ID);
    expect((error.cause as XoError | undefined)?.code).toBe('timeout');
    // The accept waits 40 s: longer than the service's 25 s window before it answers 202.
    expect(timeouts).toContain(40_000);
    expect(r.fake.accepts).toHaveLength(1);
    expect(r.fake.reads).toBeGreaterThan(1);
  });

  test('placeStory: reads of the quote that never answer still end within the 60 s budget', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    fakeRequestTimeouts();
    const r = rig(smartWallet, { maxRetries: 3 });
    let acceptedAt = 0;
    r.fake.accept = () => {
      acceptedAt = Date.now();
      return HttpResponse.json(
        { state: 'MATCHING', pendingReason: 'still settling' },
        { status: 202 },
      );
    };
    // Every read hangs: only a timeout or the budget ends it.
    r.fake.read = () => new Promise<Response>(() => {});
    let endedAt = 0;
    const placing = placeStory(r.ctx, request).catch((error: unknown) => {
      endedAt = Date.now();
      return error;
    });
    for (let waited = 0; endedAt === 0 && waited < 400_000; waited += 500) {
      await vi.advanceTimersByTimeAsync(500);
    }
    const error = (await placing) as XoError;

    expect(error.code).toBe('story_pending');
    expect(error.mayHaveLanded).toBe(true);
    expect(error.quoteId).toBe(STORY_QUOTE_ID);
    expect(r.fake.accepts).toHaveLength(1);
    // The budget is a cap: no read, retry or wait runs past it.
    expect(endedAt - acceptedAt).toBeLessThanOrEqual(60_000 + 500);
  });

  test('placeStory: a dropped accept connection is never sent again: it polls, then mayHaveLanded', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const r = rig(smartWallet, { maxRetries: 3 });
    r.fake.accept = () => HttpResponse.error();
    r.fake.read = () => quotedAnswer();

    const placing = caught(() => placeStory(r.ctx, request));
    await vi.advanceTimersByTimeAsync(200_000);
    const error = (await placing) as XoError;

    expect(error.code).toBe('story_pending');
    expect(error.mayHaveLanded).toBe(true);
    expect(r.fake.accepts).toHaveLength(1);
  });

  test('placeStory: a CANCELLED story was not placed: story_not_placed, mayHaveLanded false', async () => {
    const r = rig();
    r.fake.accept = () =>
      HttpResponse.json(
        {
          error: { code: 'RFQ_SERVICE_TIMEOUT', message: 'may still complete' },
        },
        { status: 504 },
      );
    const placed = placedAnswer();
    r.fake.read = () => ({
      ...placed,
      state: 'CANCELLED',
      story: {
        ...placed.story,
        state: 'CANCELLED',
        status: 'failed',
        failureReason: 'market not created',
      },
    });

    const error = (await caught(() => placeStory(r.ctx, request))) as XoError;

    expect(error.code).toBe('story_not_placed');
    expect(error.mayHaveLanded).toBe(false);
    expect(error.quoteId).toBe(STORY_QUOTE_ID);
    expect(r.fake.accepts).toHaveLength(1);
    expect(r.fake.reads).toBe(1);
  });

  test('placeStory: FAILED can still turn into FILL_AFTER_FAILURE: it keeps reading, then the story is placed', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const r = rig();
    r.fake.accept = () =>
      HttpResponse.json(
        {
          error: { code: 'RFQ_SERVICE_TIMEOUT', message: 'may still complete' },
        },
        { status: 504 },
      );
    const placed = placedAnswer();
    const failed = {
      ...placed,
      state: 'FAILED',
      story: {
        ...placed.story,
        state: 'FAILED',
        status: 'failed',
        failureReason: 'match failed',
      },
    };
    const filledAfterFailure = {
      ...placed,
      state: 'FILL_AFTER_FAILURE',
      story: { ...placed.story, state: 'FILL_AFTER_FAILURE' },
    };
    r.fake.read = (n) => (n < 2 ? failed : filledAfterFailure);

    const placing = placeStory(r.ctx, request).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(200_000);
    const result = await placing;

    const quote = toStoryQuote(filledAfterFailure as never);
    expect(result).toEqual({ placed: true, story: quote.story });
    expect(r.fake.accepts).toHaveLength(1);
    expect(r.fake.reads).toBe(3);
  });

  test('placeStory: still FAILED when the budget ends: story_pending, mayHaveLanded true, with the quote id', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const r = rig();
    r.fake.accept = () =>
      HttpResponse.json(
        {
          error: { code: 'RFQ_SERVICE_TIMEOUT', message: 'may still complete' },
        },
        { status: 504 },
      );
    const placed = placedAnswer();
    r.fake.read = () => ({
      ...placed,
      state: 'FAILED',
      story: {
        ...placed.story,
        state: 'FAILED',
        status: 'failed',
        failureReason: 'match failed',
      },
    });

    const placing = caught(() => placeStory(r.ctx, request));
    await vi.advanceTimersByTimeAsync(200_000);
    const error = (await placing) as XoError;

    expect(error).toBeInstanceOf(XoError);
    expect(error.code).toBe('story_pending');
    expect(error.mayHaveLanded).toBe(true);
    expect(error.quoteId).toBe(STORY_QUOTE_ID);
    expect(error.message).toContain('FAILED');
    // The accept is sent once; only the quote is read again.
    expect(r.fake.accepts).toHaveLength(1);
    expect(r.fake.reads).toBeGreaterThan(1);
  });

  test('placeStory: FILL_AFTER_FAILURE holds a filled position: the story is placed', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const r = rig();
    r.fake.accept = () =>
      HttpResponse.json(
        {
          error: { code: 'RFQ_SERVICE_TIMEOUT', message: 'may still complete' },
        },
        { status: 504 },
      );
    const placed = placedAnswer();
    const filledAfterFailure = {
      ...placed,
      state: 'FILL_AFTER_FAILURE',
      story: { ...placed.story, state: 'FILL_AFTER_FAILURE' },
    };
    r.fake.read = () => filledAfterFailure;

    const placing = placeStory(r.ctx, request).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(200_000);
    const result = await placing;

    const quote = toStoryQuote(filledAfterFailure as never);
    expect(quote.story).not.toBeNull();
    expect(result).toEqual({ placed: true, story: quote.story });
    expect(r.fake.accepts).toHaveLength(1);
    expect(r.fake.reads).toBe(1);
  });

  test('placeStory: a refusal of the accept is thrown with its service code, mayHaveLanded false', async () => {
    const r = rig();
    r.fake.accept = () =>
      HttpResponse.json(
        {
          error: {
            code: 'BALANCE_INSUFFICIENT',
            message: 'Not enough USDC.',
          },
        },
        { status: 409 },
      );

    const error = (await caught(() => placeStory(r.ctx, request))) as XoError;

    expect(error.code).toBe('BALANCE_INSUFFICIENT');
    expect(error.status).toBe(409);
    expect(error.mayHaveLanded).toBe(false);
    expect(error.quoteId).toBe(STORY_QUOTE_ID);
    expect(r.fake.reads).toBe(0);
  });

  test("placeStory: a wallet that is not the account's is refused before any request", async () => {
    const r = rig();
    r.fake.wallet = `0x${'cd'.repeat(20)}`;

    const error = (await caught(() => placeStory(r.ctx, request))) as XoError;

    expect(error).toBeInstanceOf(UserInputError);
    expect(error.code).toBe('story_wallet_mismatch');
    expect(error.mayHaveLanded).toBe(false);
    // Only the account's own wallet was read: nothing was quoted, read on chain or signed.
    expect(calls(r)).toEqual(['GET /api/users/me']);
    expect(r.chain.calls).toEqual([]);
  });

  test('placeStory: a quote expired before the accept is refused, nothing sent', async () => {
    const r = rig();
    r.fake.quote = () => ({
      ...storyQuoteCreatedAnswer(),
      wallet: SMART_WALLET,
      expiresAt: '2026-10-17T23:59:59.000Z',
    });

    const error = (await caught(() => placeStory(r.ctx, request))) as XoError;

    expect(error.code).toBe('story_quote_expired');
    expect(error.mayHaveLanded).toBe(false);
    expect(r.fake.accepts).toEqual([]);
    expect(calls(r)).toEqual(['GET /api/users/me', `POST ${QUOTE_PATH}`]);
  });

  test("placeStory: a signer slower than the quote's lifetime is refused after signing, nothing sent", async () => {
    const r = rig();
    // The quote is open until 10.5 s past the server's time when it arrives.
    r.fake.quote = () => ({
      ...storyQuoteCreatedAnswer(),
      wallet: SMART_WALLET,
      expiresAt: new Date(NOW_MS + 10_500).toISOString(),
    });
    let now = NOW_MS;
    const clock = new Clock({
      fetchServerTimeSec: async () => Math.floor(now / 1000),
      now: () => now,
    });
    let signatures = 0;
    // Signing takes 10.7 s: 200 ms past the quote's end, within the same second.
    const slow = {
      ...signer,
      signTypedData: (td: Parameters<typeof signer.signTypedData>[0]) => {
        signatures += 1;
        now += 10_700;
        return signer.signTypedData(td);
      },
    };
    const ctx = {
      ...r.ctx,
      clock,
      secure: { ...r.ctx.secure, signer: slow },
    } as typeof r.ctx;

    const error = (await caught(() => placeStory(ctx, request))) as XoError;

    expect(error.code).toBe('story_quote_expired');
    expect(error.mayHaveLanded).toBe(false);
    expect(error.quoteId).toBe(STORY_QUOTE_ID);
    expect(signatures).toBe(1);
    expect(r.fake.accepts).toEqual([]);
    expect(calls(r)).toEqual(['GET /api/users/me', `POST ${QUOTE_PATH}`]);
  });

  test('placeStory: a pack quote uses /packs/:id/quotes', async () => {
    const r = rig();
    const result = await placeStory(r.ctx, { stake: '5', packId: PACK_ID });

    expect(result.placed).toBe(true);
    expect(r.fake.quotes).toEqual([
      { path: `/api/stories/packs/${PACK_ID}/quotes`, body: { stake: '5' } },
    ]);
    expect(r.fake.accepts).toHaveLength(1);
  });

  test('placeStory: an EOA trading wallet signs with type 0', async () => {
    const r = rig(eoa);
    await placeStory(r.ctx, request);

    const { order } = r.fake.accepts[0] as {
      order: Record<string, string | number>;
    };
    expect(order.signatureType).toBe(0);
    expect(order.maker).toBe(signer.address);
    expect(order.signer).toBe(signer.address);
    const { signature, ...fields } = order;
    const struct = {
      salt: BigInt(fields.salt as string),
      maker: fields.maker as Address,
      signer: fields.signer as Address,
      beneficiary: fields.beneficiary as Address,
      tokenId: BigInt(fields.tokenId as string),
      makerAmount: BigInt(fields.makerAmount as string),
      takerAmount: BigInt(fields.takerAmount as string),
      expiration: BigInt(fields.expiration as string),
      nonce: BigInt(fields.nonce as string),
      identifier: fields.identifier as Hex,
      metadata: fields.metadata as Hex,
      side: 0 as const,
      signatureType: 0 as const,
    };
    const recovered = await recoverTypedDataAddress({
      ...orderTypedData(
        struct,
        orderDomain(env.chainId, env.contracts.ctfExchange),
      ),
      signature: signature as Hex,
    });
    expect(recovered).toBe(signer.address);
  });

  test('placeStory: the minStake of fetchStoryLimits (6 dp) is a stake it takes, sent to the cent', async () => {
    const r = rig();
    const { minStake } = await fetchStoryLimits(r.ctx);
    expect(minStake).toBe('1.000000');

    const result = await placeStory(r.ctx, { stake: minStake, legs: LEGS });

    expect(result.placed).toBe(true);
    expect(r.fake.quotes).toEqual([
      { path: QUOTE_PATH, body: { stake: '1.00', legs: LEGS } },
    ]);
  });

  test('placeStory: a stake whose sub-cent part is not zero is refused: 1.005000', async () => {
    const r = rig();
    const error = (await caught(() =>
      placeStory(r.ctx, { stake: '1.005000', legs: LEGS }),
    )) as XoError;
    expect(error.code).toBe('invalid_input');
    expect(error.message).not.toMatch(/whole cents/);
    expect(r.backend.requests).toEqual([]);
  });

  test('placeStory: the request is checked before anything is sent', async () => {
    const r = rig();
    for (const bad of [
      { stake: 5 },
      { stake: 5, legs: LEGS, packId: PACK_ID },
      { stake: 0, legs: LEGS },
      { stake: '5.001', legs: LEGS },
      { stake: 5, legs: [] },
      { stake: 5, packId: 'not-a-uuid' },
    ]) {
      const error = (await caught(() =>
        placeStory(r.ctx, bad as PlaceStoryRequest),
      )) as XoError;
      expect(error.code).toBe('invalid_input');
      expect(error.mayHaveLanded).toBe(false);
    }
    expect(r.backend.requests).toEqual([]);
  });
});

describe('shareStory', () => {
  test('shareStory: POST once, returns the share id', async () => {
    const r = rig();
    const { record } = routing(r.backend);
    const bodies: unknown[] = [];
    server.use(
      http.post(`${BASE}/stories/quotes/:id/share`, async ({ request }) => {
        record(request);
        bodies.push(await request.text());
        return HttpResponse.json({ shareId: STORY_SHARE_ID });
      }),
    );

    const shared = await shareStory(r.ctx, {
      quoteId: STORY_QUOTE_ID.toUpperCase().replace('0X', '0x'),
    });

    expect(shared).toEqual({
      shareId: STORY_SHARE_ID,
      url: `https://app.xo.test/stories/s/${STORY_SHARE_ID}`,
    });
    expect(calls(r)).toEqual([
      `POST /api/stories/quotes/${STORY_QUOTE_ID}/share`,
    ]);
    expect(r.backend.requests[0]?.authorization).toMatch(/^Bearer xo_sk_/);
    expect(bodies).toHaveLength(1);
  });
  test('shareStory: on mainnet the url is null for now; a config with an appUrl gets a link', async () => {
    const r = rig();
    const mainnet = await shareStory(
      { ...r.ctx, env: production },
      { quoteId: STORY_QUOTE_ID },
    );
    expect(mainnet).toEqual({ shareId: STORY_SHARE_ID, url: null });
    const withApp = await shareStory(
      { ...r.ctx, env: { ...production, appUrl: 'https://app.example.com' } },
      { quoteId: STORY_QUOTE_ID },
    );
    expect(withApp.url).toBe(
      `https://app.example.com/stories/s/${STORY_SHARE_ID}`,
    );
    const { appUrl: _none, ...withoutApp } = env;
    const bare = await shareStory(
      { ...r.ctx, env: withoutApp },
      { quoteId: STORY_QUOTE_ID },
    );
    expect(bare).toEqual({ shareId: STORY_SHARE_ID, url: null });
  });
});
