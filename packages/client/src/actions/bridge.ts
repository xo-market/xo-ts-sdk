import { z } from 'zod';
import { withLanded } from '../account/internal';
import type { ActionContext } from '../clients/context';
import {
  AuthRequiredError,
  makeErrorGuard,
  RateLimitError,
  RequestAbortedError,
  RequestRejectedError,
  SigningError,
  TimeoutError,
  TransactionFailedError,
  TransportError,
  UnexpectedResponseError,
  UserInputError,
  XoError,
} from '../core/errors';
import { type Paginated, toPaginated } from '../core/paginated';
import {
  parseRequestOptions,
  type RequestOptions,
} from '../core/requestOptions';
import { singlePage } from '../data/pages';
import {
  minedTransactionHandle,
  type TransactionHandle,
} from '../models/account';
import {
  type BridgeAsset,
  type BridgeDirection,
  type BridgeHistoryItem,
  type BridgeTransfer,
  type DepositAddress,
  toBridgeHistoryItem,
} from '../models/funds';
import {
  abortedBy,
  fields,
  noCursor,
  openForSend,
  pageNumberOf,
  parseInput,
  parseSendInput,
  secureOf,
} from './internal';

// Deposits into XO and withdrawals out of it, through the bridge (Unifold). A deposit is any
// token the bridge takes, sent to one of the trading wallet's deposit addresses: it lands as
// USDC in the trading wallet. A withdrawal sends USDC from the trading wallet once, and the
// bridge delivers the token you pick, on the chain you pick, to the recipient you give.
//
// Lists and reads are reads: they take the options of a read and are retried like one. A
// withdrawal is sent once and never repeated; an error after which money may have moved says
// `mayHaveLanded: true`, with the `transactionHash` (or the `nonce`) to look it up by.

/** The errors of the deposit and withdrawal reads. */
export type BridgeReadError =
  | UserInputError
  | AuthRequiredError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError
  | XoError;
/** The guard of {@link BridgeReadError}. */
export const BridgeReadError = makeErrorGuard(
  UserInputError,
  AuthRequiredError,
  RequestRejectedError,
  RateLimitError,
  TimeoutError,
  TransportError,
  RequestAbortedError,
  UnexpectedResponseError,
  XoError,
);

/** The errors of a withdrawal. */
export type BridgeSendError =
  | UserInputError
  | AuthRequiredError
  | SigningError
  | TransactionFailedError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | UnexpectedResponseError
  | XoError;
/** The guard of {@link BridgeSendError}. */
export const BridgeSendError = makeErrorGuard(
  UserInputError,
  AuthRequiredError,
  SigningError,
  TransactionFailedError,
  RequestRejectedError,
  RateLimitError,
  TimeoutError,
  TransportError,
  UnexpectedResponseError,
  XoError,
);

/** The errors of {@link SecureClient.listDepositAssets}. */
export type ListDepositAssetsError = BridgeReadError;
/** The guard of {@link ListDepositAssetsError}. */
export const ListDepositAssetsError = BridgeReadError;
/** The errors of {@link SecureClient.fetchDepositAddresses}. */
export type FetchDepositAddressesError = BridgeReadError;
/** The guard of {@link FetchDepositAddressesError}. */
export const FetchDepositAddressesError = BridgeReadError;
/** The errors of {@link SecureClient.listWithdrawAssets}. */
export type ListWithdrawAssetsError = BridgeReadError;
/** The guard of {@link ListWithdrawAssetsError}. */
export const ListWithdrawAssetsError = BridgeReadError;
/** The errors of {@link SecureClient.listBridgeTransfers}. */
export type ListBridgeTransfersError = BridgeReadError;
/** The guard of {@link ListBridgeTransfersError}. */
export const ListBridgeTransfersError = BridgeReadError;
/** The errors of {@link SecureClient.fetchBridgeTransfer}. */
export type FetchBridgeTransferError = BridgeReadError;
/** The guard of {@link FetchBridgeTransferError}. */
export const FetchBridgeTransferError = BridgeReadError;
/** The errors of {@link SecureClient.waitForBridgeTransfer}. */
export type WaitForBridgeTransferError = BridgeReadError;
/** The guard of {@link WaitForBridgeTransferError}. */
export const WaitForBridgeTransferError = BridgeReadError;
/** The errors of {@link SecureClient.listBridgeHistory}. */
export type ListBridgeHistoryError = BridgeReadError;
/** The guard of {@link ListBridgeHistoryError}. */
export const ListBridgeHistoryError = BridgeReadError;
/** The errors of {@link SecureClient.withdraw}. */
export type WithdrawError = BridgeSendError;
/** The guard of {@link WithdrawError}. */
export const WithdrawError = BridgeSendError;

const DIRECTIONS = ['deposit', 'withdraw'] as const;

/** Lists the tokens and chains a deposit can be sent from. */
export function listDepositAssets(
  ctx: ActionContext,
  options?: RequestOptions,
): Paginated<BridgeAsset> {
  const call = parseRequestOptions(options);
  const secure = secureOf(ctx, 'listDepositAssets');
  secure.assertOpen();
  return toPaginated(
    'depositAssets',
    (cursor) => {
      noCursor(cursor);
      return singlePage(
        () => secure.bridge.listDepositAssets(call),
        (assets) => assets,
      );
    },
    (asset) => asset,
  );
}

/** Reads the trading wallet's deposit addresses, one per chain family. */
export async function fetchDepositAddresses(
  ctx: ActionContext,
  options?: RequestOptions,
): Promise<DepositAddress[]> {
  const call = parseRequestOptions(options);
  const secure = secureOf(ctx, 'fetchDepositAddresses');
  secure.assertOpen();
  return secure.bridge.fetchDepositAddresses(call);
}

/** Lists the tokens and chains a withdrawal can deliver. */
export function listWithdrawAssets(
  ctx: ActionContext,
  options?: RequestOptions,
): Paginated<BridgeAsset> {
  const call = parseRequestOptions(options);
  const secure = secureOf(ctx, 'listWithdrawAssets');
  secure.assertOpen();
  return toPaginated(
    'withdrawAssets',
    (cursor) => {
      noCursor(cursor);
      return singlePage(
        () => secure.bridge.listWithdrawAssets(call),
        (assets) => assets,
      );
    },
    (asset) => asset,
  );
}

/** What {@link SecureClient.withdraw} takes. */
export type WithdrawRequest = {
  /** What the recipient gets: an asset from `listWithdrawAssets`, or its `assetId`. */
  asset: BridgeAsset | string;
  /** How much USDC leaves the trading wallet, such as `'25'`: at most 6 decimals. */
  amount: string;
  /**
   * Who receives it, as the asset's chain writes addresses. A valid address that is wrong
   * cannot be undone: check it before you withdraw.
   */
  recipient: string;
};

const WithdrawSchema = z.strictObject({
  asset: z.union([fields.text(), z.looseObject({ assetId: fields.text() })]),
  amount: fields.text('a USDC amount such as "25"'),
  recipient: fields.text('an address'),
});

/** What {@link SecureClient.withdraw} returns. */
export type BridgeWithdrawal = {
  /** The withdrawal: follow it with `waitForBridgeTransfer({ transferId })`. */
  transfer: BridgeTransfer;
  /** The USDC transfer out of the trading wallet, already mined. */
  transaction: TransactionHandle;
};

/** Withdraws from XO: sends the USDC once to the bridge, which delivers the asset. */
export async function withdraw(
  ctx: ActionContext,
  request: WithdrawRequest,
): Promise<BridgeWithdrawal> {
  const input = parseSendInput('withdraw', request, WithdrawSchema);
  const secure = openForSend(ctx, 'withdraw');
  const { transfer, tx } = await secure.bridge.withdraw({
    asset:
      typeof input.asset === 'string'
        ? input.asset
        : (input.asset as BridgeAsset),
    amount: input.amount,
    recipient: input.recipient,
  });
  return { transfer, transaction: minedTransactionHandle(tx) };
}

/** What {@link SecureClient.listBridgeTransfers} takes. */
export type ListBridgeTransfersRequest = {
  /** Only deposits, or only withdrawals. */
  direction?: BridgeDirection;
};

const TransfersSchema = z.strictObject({
  direction: fields.oneOf(DIRECTIONS).optional(),
});

/** Lists the deposits and withdrawals the bridge has, newest first. */
export function listBridgeTransfers(
  ctx: ActionContext,
  request?: ListBridgeTransfersRequest,
  options?: RequestOptions,
): Paginated<BridgeTransfer> {
  const input = parseInput('listBridgeTransfers', request, TransfersSchema);
  const call = parseRequestOptions(options);
  const secure = secureOf(ctx, 'listBridgeTransfers');
  secure.assertOpen();
  const filter =
    input.direction === undefined ? {} : { direction: input.direction };
  return toPaginated(
    'bridgeTransfers',
    (cursor) => {
      noCursor(cursor);
      return singlePage(
        () => secure.bridge.listTransfers(filter, call),
        (transfers) => transfers,
      );
    },
    (transfer) => transfer,
  );
}

/** What {@link SecureClient.fetchBridgeTransfer} and `waitForBridgeTransfer` take. */
export type BridgeTransferRequest = {
  /** A withdrawal's XO transaction hash, or a deposit's `transferId`. */
  transferId: string;
};

const TransferSchema = z.strictObject({ transferId: fields.text() });

/** Reads one deposit or withdrawal. */
export async function fetchBridgeTransfer(
  ctx: ActionContext,
  request: BridgeTransferRequest,
  options?: RequestOptions,
): Promise<BridgeTransfer> {
  const input = parseInput('fetchBridgeTransfer', request, TransferSchema);
  const call = parseRequestOptions(options);
  const secure = secureOf(ctx, 'fetchBridgeTransfer');
  secure.assertOpen();
  return secure.bridge.fetchTransfer(input, call);
}

/** The options of {@link SecureClient.waitForBridgeTransfer}. */
export type WaitForBridgeTransferOptions = {
  /** Ends the wait early: it rejects with the signal's reason. */
  signal?: AbortSignal;
  /** How long to wait in all, in milliseconds: 1 to 86 400 000. Defaults to one hour. */
  timeout?: number;
};

const MAX_WAIT_MS = 86_400_000;

function readWaitOptions(options: unknown): WaitForBridgeTransferOptions {
  const refused = (message: string) =>
    withLanded(
      new UserInputError(message, { code: 'invalid_request_options' }),
      false,
    );
  if (options === undefined) {
    return {};
  }
  if (
    typeof options !== 'object' ||
    options === null ||
    Array.isArray(options)
  ) {
    throw refused('options must be an object with signal and timeout');
  }
  const record = options as Record<string, unknown>;
  const unknown = Object.keys(record).find(
    (key) => key !== 'signal' && key !== 'timeout',
  );
  if (unknown !== undefined) {
    throw refused(
      `options has an unknown key "${unknown.slice(0, 40)}" (allowed: signal, timeout)`,
    );
  }
  const { signal, timeout } = record;
  if (signal !== undefined && !(signal instanceof AbortSignal)) {
    throw refused('options.signal must be an AbortSignal');
  }
  if (
    timeout !== undefined &&
    (typeof timeout !== 'number' ||
      !Number.isInteger(timeout) ||
      timeout < 1 ||
      timeout > MAX_WAIT_MS)
  ) {
    throw refused(
      `options.timeout must be a whole number of milliseconds from 1 to ${MAX_WAIT_MS} (24 hours)`,
    );
  }
  return {
    ...(signal === undefined ? {} : { signal }),
    ...(timeout === undefined ? {} : { timeout }),
  };
}

/** Reads a deposit or withdrawal until it is final: `COMPLETE`, `FAILED` or `REFUNDED`. */
export async function waitForBridgeTransfer(
  ctx: ActionContext,
  request: BridgeTransferRequest,
  options?: WaitForBridgeTransferOptions,
): Promise<BridgeTransfer> {
  const input = parseInput('waitForBridgeTransfer', request, TransferSchema);
  const { signal, timeout } = readWaitOptions(options);
  const secure = secureOf(ctx, 'waitForBridgeTransfer');
  secure.assertOpen();
  if (signal?.aborted) {
    throw withLanded(abortedBy(signal), false);
  }
  try {
    return await secure.bridge.waitForTransfer(input, {
      ...(signal === undefined ? {} : { signal }),
      ...(timeout === undefined ? {} : { timeoutMs: timeout }),
    });
  } catch (error) {
    if (signal?.aborted) {
      throw withLanded(abortedBy(signal), false);
    }
    throw error;
  }
}

/** What {@link SecureClient.listBridgeHistory} takes. */
export type ListBridgeHistoryRequest = {
  /** Finished on or after this time (ISO 8601). */
  dateFrom?: string;
  /** Finished on or before this time; a bare date (`2026-12-31`) covers the whole UTC day. */
  dateTo?: string;
};

const HistorySchema = z.strictObject({
  dateFrom: fields.text().optional(),
  dateTo: fields.text().optional(),
});

const HISTORY_PAGE = 50;

/** Lists the account's finished deposits and withdrawals, from XO's records. */
export function listBridgeHistory(
  ctx: ActionContext,
  request?: ListBridgeHistoryRequest,
  options?: RequestOptions,
): Paginated<BridgeHistoryItem> {
  const input = parseInput('listBridgeHistory', request, HistorySchema);
  const call = parseRequestOptions(options);
  const secure = secureOf(ctx, 'listBridgeHistory');
  secure.assertOpen();
  return toPaginated(
    'bridgeHistory',
    (cursor) =>
      ctx.data.account.bridgeActivities(
        { ...input, take: HISTORY_PAGE, page: pageNumberOf(cursor) },
        call,
      ),
    toBridgeHistoryItem,
  );
}
