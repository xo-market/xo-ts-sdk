// Internal: placing a story (quote, sign, accept) and sharing one. The actions in
// actions/stories.ts check the request and call these.
//
// The flow, as the Stories service checks an accept:
// 1. The trading wallet must be the account's wallet (the one `/users/me` names): the service
//    takes the order's maker from the session, and refuses any other.
// 2. One quote, for the legs or a pack, and a stake.
// 3. The buy order of the quote: BUY the Yes token of the market the accept will create
//    (`computeNextMarketIds(wallet, USDC, salt = quoteId)` on the market manager), paying the
//    quote's debit for its shares, with the exchange nonce of the maker, valid for 600 s (the
//    service needs at least 360 s), signed as the trader: type 0 for a plain wallet, 3 for a
//    smart wallet.
// 4. A quote that expired before the accept is refused here, nothing sent.
// 5. One accept, never retried, with a timeout longer than the service's 25 s answer window.
// 6. The accept's answer is the service's own record, not a story: the story is read from the
//    quote. After a 2xx, a 202, a timeout, a lost connection or a 5xx, the quote is read until
//    the story is placed or cancelled, for up to 60 s. `FAILED` is not an end: the service can
//    still find a fill after it (`FILL_AFTER_FAILURE`), so the reads go on. Still unknown, or
//    still `FAILED`: `story_pending`, with `mayHaveLanded: true` and the quote id.
//
// The codes the Stories service answers with, as the backend relays them, reach the caller as
// the `code` of a `RequestRejectedError` (`RateLimitError` for a 429), as sent. On the reads and
// quotes: `INVALID_REQUEST`, `NOT_FOUND`, `FORBIDDEN`, `HALTED`, `OUTSIDE_LIMITS`,
// `DUPLICATE_CONDITION`, `INCOMPATIBLE`, `IMPLIED`, `SAME_GAME_UNSUPPORTED`,
// `SAME_GAME_UNPRICEABLE`, `MATCH_CLOSED`, `SELECTION_UNAVAILABLE`, `UNKNOWN_LEG`,
// `LEG_NOT_SETTLEABLE`, `QUOTE_UNAVAILABLE`, `NONCE_UNKNOWN`, `FEED_UNAVAILABLE`,
// `SERVICE_UNAVAILABLE`, `RATE_LIMITED`, `PACK_UNAVAILABLE`, `PACK_SOLD_OUT`,
// `PACK_ALREADY_PURCHASED`, `PACK_PURCHASE_PENDING`, `PACK_BOOST_UNAVAILABLE`, and the
// backend's `WALLET_REQUIRED`, `INVALID_PAGE`, `RFQ_SERVICE_ERROR`, `RFQ_SERVICE_UNAVAILABLE`,
// `RFQ_SERVICE_TIMEOUT` and `INTERNAL_ERROR`. On the accept, also: `QUOTE_ID_MISMATCH`,
// `QUOTE_CONSUMED`, `ORDER_INVALID`, `EXPOSURE_LIMIT`, `BALANCE_INSUFFICIENT`,
// `MARKET_NONCE_MOVED`, `ACCEPT_IN_PROGRESS`, `ACCEPT_FAILED`, `ACCEPT_PENDING`,
// `INVALID_STATE`, `ORDER_EXPIRES_TOO_SOON` and `XO_BUDGET_EXHAUSTED`. `REQUOTE` is the one
// turned into a value.

import {
  type Address,
  decodeFunctionResult,
  encodeFunctionData,
  type Hex,
  zeroAddress,
} from 'viem';
import { withLanded } from '../account/internal';
import type { ActionContext, SecureParts } from '../clients/context';
import { isSameAddress } from '../core/address';
import {
  AuthRequiredError,
  type RequestRejectedError,
  UserInputError,
  XoError,
} from '../core/errors';
import { sleep } from '../core/retry';
import type { DecimalString } from '../core/types';
import type { Story } from '../models/stories';
import { randomSalt } from '../orderbook/builder';
import { placementOutcome } from '../orderbook/placement';
import { readNonce } from '../orderbook/trading';
import { orderDomain, orderTypedData, toWireOrder } from '../signing/order';
import { signAsTrader } from '../wallet/identity';
import { toStoryQuote } from './map';
import { RequoteBodySchema, type StoryQuoteCreatedWire } from './wire';

/** The accept's own timeout: longer than the service's 25 s window before it answers 202. */
export const ACCEPT_TIMEOUT_MS = 40_000;
/** How long the quote is read for, after an accept whose outcome is not known yet. */
export const SETTLE_BUDGET_MS = 60_000;
/** The wait between two reads of the quote. */
export const SETTLE_INTERVAL_MS = 2_000;
/** How long the signed order is valid: the service needs at least 360 s. */
export const ORDER_LIFETIME_SEC = 600;

/**
 * The ledger states of a placed story: matched, then resolved or closed. `FILL_AFTER_FAILURE`
 * too: the market was filled after the placing had failed, so the story holds its position
 * while XO reconciles it, and it goes on to `ACTIVE`.
 */
const PLACED_STATES: ReadonlySet<string> = new Set([
  'ACTIVE',
  'FILL_AFTER_FAILURE',
  'PROPOSED',
  'RESOLVED',
  'REFUND_DUE',
  'CLOSED',
  'REFUNDED',
]);
/**
 * The ledger states of a story that was not placed and never will be: the service moves a
 * `CANCELLED` story nowhere. Not `FAILED`: the service can still move it to `FILL_AFTER_FAILURE`
 * (a fill found after the failure path ran), so a `FAILED` story may yet be placed.
 */
const NOT_PLACED_STATES: ReadonlySet<string> = new Set(['CANCELLED']);
/** A ledger state that may still turn into a filled one: the quote is read again. */
const MAY_STILL_FILL_STATE = 'FAILED';

/** `XOClobMarketManager.computeNextMarketIds`: the ids of the next market a creator makes. */
export const MARKET_MANAGER_ABI = [
  {
    type: 'function',
    name: 'computeNextMarketIds',
    stateMutability: 'view',
    inputs: [
      { name: 'creator', type: 'address' },
      { name: 'collateralToken', type: 'address' },
      { name: 'salt', type: 'bytes32' },
    ],
    outputs: [
      { name: 'questionId', type: 'bytes32' },
      { name: 'conditionId', type: 'bytes32' },
      { name: 'outcome1TokenId', type: 'uint256' },
      { name: 'outcome2TokenId', type: 'uint256' },
    ],
  },
] as const;

/** What to quote: legs, or a featured pack. The stake is USD in whole cents. */
export type StoryQuoteInput =
  | { stake: string; legs: { fixtureId: string; key: string }[] }
  | { stake: string; packId: string };

/** What placing a story ends with. */
export type PlaceStoryOutcome =
  | { placed: true; story: Story }
  | {
      placed: false;
      reason: 'requote';
      price: DecimalString;
      expiresAt: string;
      /** The requote's id: the same quote's, or for a pack, a new quote's. */
      quoteId: string;
    };

/** Sets `quoteId` on an error, as `withLanded` sets `mayHaveLanded`: once, never overwritten. */
function withQuoteId<E extends XoError>(error: E, quoteId: string): E {
  if (error.quoteId === undefined) {
    try {
      Object.defineProperty(error, 'quoteId', {
        value: quoteId,
        enumerable: true,
        configurable: true,
      });
    } catch {
      // A frozen error keeps what it has.
    }
  }
  return error;
}

/** An error from before the accept was sent: nothing was placed. */
function notSent(error: unknown, quoteId?: string): unknown {
  if (!(error instanceof XoError)) {
    return error;
  }
  const marked = withLanded(error, false);
  return quoteId === undefined ? marked : withQuoteId(marked, quoteId);
}

/** The predicted Yes token of the market the accept creates for `wallet` and `quoteId`. */
async function nextYesToken(
  ctx: ActionContext,
  wallet: Address,
  quoteId: Hex,
): Promise<bigint> {
  const data = encodeFunctionData({
    abi: MARKET_MANAGER_ABI,
    functionName: 'computeNextMarketIds',
    args: [wallet, ctx.env.contracts.usdc, quoteId],
  });
  let result: [Hex, Hex, bigint, bigint];
  try {
    const raw = await ctx.chain.readContract({
      to: ctx.env.contracts.clobMarketManager,
      data,
    });
    result = decodeFunctionResult({
      abi: MARKET_MANAGER_ABI,
      functionName: 'computeNextMarketIds',
      data: raw,
    }) as [Hex, Hex, bigint, bigint];
  } catch {
    // No `cause`: an RPC error can carry the node URL, and the URL a key.
    throw new XoError(
      "Reading the story market's token id (computeNextMarketIds) failed",
      { code: 'story_token_unavailable', service: 'chain' },
    );
  }
  return result[2];
}

/** The quote, from the legs or the pack. */
function requestQuote(
  ctx: ActionContext,
  input: StoryQuoteInput,
): Promise<StoryQuoteCreatedWire> {
  return 'packId' in input
    ? ctx.data.stories.createPackQuote(input.packId, input.stake)
    : ctx.data.stories.createQuote({ stake: input.stake, legs: input.legs });
}

/**
 * Places a story: checks the wallet, quotes, signs the quote's buy order and accepts it once.
 * See the module comment for the flow.
 */
export async function placeStoryFlow(
  ctx: ActionContext,
  secure: SecureParts,
  input: StoryQuoteInput,
): Promise<PlaceStoryOutcome> {
  const { identity, signer } = secure;
  let quote: StoryQuoteCreatedWire;
  let wire: ReturnType<typeof toWireOrder>;
  try {
    const account = await ctx.data.account.me();
    if (!isSameAddress(account.walletPublicKey, identity.address)) {
      throw new UserInputError(
        "The trading wallet is not the account's wallet: a story is placed from the wallet XO holds for the account. Sign in with that wallet",
        { code: 'story_wallet_mismatch' },
      );
    }
    secure.assertOpen();
    quote = await requestQuote(ctx, input);
  } catch (error) {
    throw notSent(error);
  }
  const quoteId = quote.quoteId;
  try {
    const tokenId = await nextYesToken(ctx, identity.address, quoteId as Hex);
    const nonce = await readNonce(
      ctx.chain,
      ctx.env.contracts.ctfExchange,
      identity.address,
    );
    const nowSec = ctx.clock.nowSec();
    const struct = {
      salt: randomSalt(),
      maker: identity.address,
      signer: identity.address,
      beneficiary: zeroAddress,
      tokenId,
      makerAmount: BigInt(quote.debitBaseUnits),
      takerAmount: BigInt(quote.sharesBaseUnits),
      expiration: BigInt(nowSec + ORDER_LIFETIME_SEC),
      nonce,
      identifier: `0x${'00'.repeat(16)}` as Hex,
      metadata: `0x${'00'.repeat(32)}` as Hex,
      side: 0 as const,
      signatureType: identity.signatureType,
    };
    const signature = await signAsTrader(
      identity,
      signer,
      orderTypedData(
        struct,
        orderDomain(ctx.env.chainId, ctx.env.contracts.ctfExchange),
      ),
      ctx.env.chainId,
    );
    wire = toWireOrder(struct, signature);
    const expiresAtMs = Date.parse(quote.expiresAt);
    if (!(ctx.clock.nowMs() < expiresAtMs)) {
      throw new XoError(
        'The quote expired before it could be accepted: nothing was sent. Place the story again for a new quote',
        { code: 'story_quote_expired' },
      );
    }
    secure.assertOpen();
  } catch (error) {
    throw notSent(error, quoteId);
  }
  return accept(ctx, quoteId, wire);
}

/** Sends the accept once, then settles what it did. */
async function accept(
  ctx: ActionContext,
  quoteId: string,
  order: unknown,
): Promise<PlaceStoryOutcome> {
  let requote:
    | { price: DecimalString; expiresAt: string; quoteId: string }
    | undefined;
  try {
    await ctx.data.stories.accept(quoteId, order, {
      timeoutMs: ACCEPT_TIMEOUT_MS,
      onErrorBody: (status, body) => {
        const parsed =
          status === 409 ? RequoteBodySchema.safeParse(body) : undefined;
        // The body's own quote id: the same quote re-priced, or for a pack whose boost changed,
        // a new quote on a new nonce.
        if (parsed?.success) {
          const { quote } = parsed.data.error;
          requote = {
            price: quote.price,
            expiresAt: quote.expiresAt,
            quoteId: quote.quoteId,
          };
        }
      },
    });
  } catch (error) {
    if (!(error instanceof XoError)) {
      throw error;
    }
    const outcome = placementOutcome(error);
    if (outcome !== 'mayHaveLanded') {
      if (
        requote !== undefined &&
        (error as RequestRejectedError).code === 'REQUOTE'
      ) {
        return { placed: false, reason: 'requote', ...requote };
      }
      throw withQuoteId(withLanded(error, false), quoteId);
    }
    return { placed: true, story: await settle(ctx, quoteId, error) };
  }
  return { placed: true, story: await settle(ctx, quoteId, undefined) };
}

/**
 * Reads the quote until its story is placed (returned) or cancelled (`story_not_placed`), for up
 * to {@link SETTLE_BUDGET_MS}. A `FAILED` story is read again: it can still be filled. Then
 * `story_pending`, with `mayHaveLanded: true`.
 */
async function settle(
  ctx: ActionContext,
  quoteId: string,
  acceptError: XoError | undefined,
): Promise<Story> {
  // The budget is a cap: a read (its attempts, retries and their waits) is cut at the deadline.
  const budget = new AbortController();
  const timer = setTimeout(() => budget.abort(), SETTLE_BUDGET_MS);
  try {
    return await settleWithin(ctx, quoteId, acceptError, budget.signal);
  } finally {
    clearTimeout(timer);
  }
}

async function settleWithin(
  ctx: ActionContext,
  quoteId: string,
  acceptError: XoError | undefined,
  budget: AbortSignal,
): Promise<Story> {
  const deadline = Date.now() + SETTLE_BUDGET_MS;
  let last: unknown = acceptError;
  let failed: { reason: string | null } | undefined;
  for (let first = true; ; first = false) {
    if (!first) {
      if (Date.now() + SETTLE_INTERVAL_MS > deadline) {
        break;
      }
      await sleep(SETTLE_INTERVAL_MS);
    }
    if (budget.aborted) {
      break;
    }
    // The last read's state: a read that fails leaves it unknown.
    failed = undefined;
    let quote: ReturnType<typeof toStoryQuote>;
    try {
      quote = toStoryQuote(
        await ctx.data.stories.quote(quoteId, undefined, budget),
      );
    } catch (error) {
      // The budget's own abort is not why the state is unknown: keep the error before it.
      if (budget.aborted) {
        break;
      }
      last = error;
      // A closed client or a missing key will not read the quote later either.
      if (
        error instanceof UserInputError ||
        error instanceof AuthRequiredError
      ) {
        break;
      }
      continue;
    }
    if (quote.story !== null) {
      if (quote.state === MAY_STILL_FILL_STATE) {
        failed = { reason: quote.failureReason };
        continue;
      }
      if (PLACED_STATES.has(quote.state)) {
        return quote.story;
      }
      if (NOT_PLACED_STATES.has(quote.state)) {
        const reason =
          quote.failureReason === null ? '' : ` (${quote.failureReason})`;
        throw withQuoteId(
          withLanded(
            new XoError(
              `The story was not placed: its state is ${quote.state}${reason}. Nothing was bought`,
              { code: 'story_not_placed', service: 'backend' },
            ),
            false,
          ),
          quoteId,
        );
      }
    }
  }
  const known =
    failed === undefined
      ? 'its state is not known yet'
      : `its state is still FAILED${failed.reason === null ? '' : ` (${failed.reason})`}, and XO can still find a fill after a failure`;
  throw withQuoteId(
    withLanded(
      new XoError(
        `The story may have been placed, but ${known}. Never place it again before you read it: fetchStoryQuote({ quoteId }) or listMyStories()`,
        {
          code: 'story_pending',
          service: 'backend',
          ...(last === undefined ? {} : { cause: last }),
        },
      ),
      true,
    ),
    quoteId,
  );
}

/** The link to a shared story on the XO website (`appUrl`), or `null` without one. */
export function shareUrl(
  appUrl: string | undefined,
  shareId: string,
): string | null {
  if (appUrl === undefined) {
    return null;
  }
  try {
    return new URL(`/stories/s/${encodeURIComponent(shareId)}`, appUrl).href;
  } catch {
    return null;
  }
}
