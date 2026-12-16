// Deposits and withdrawals through XO's bridge, by way of the XO backend's `/api/bridge` routes.
// The bridge's shapes stay in wire.ts and map.ts; every method here returns the models of
// models/funds.ts.
import {
  type Address,
  getAddress,
  type Hex,
  isAddress,
  isAddressEqual,
  parseUnits,
} from 'viem';
import type { TxResult } from '../account/chain';
import { withLanded } from '../account/internal';
import type { EnvironmentConfig } from '../core/env';
import {
  RequestRejectedError,
  TimeoutError,
  UserInputError,
  XoError,
} from '../core/errors';
import type { CallOptions } from '../core/requestOptions';
import { sleep } from '../core/retry';
import { type DualSchema, parseResponse } from '../core/schema';
import type { Transport } from '../core/transport';
import type {
  BridgeAsset,
  BridgeDirection,
  BridgeTransfer,
  DepositAddress,
} from '../models/funds';
import {
  chainTypeOf,
  depositAssetsOf,
  isFinal,
  mapChainType,
  mapExecution,
  mapWithdrawal,
  parseAssetId,
  withdrawAssetsOf,
} from './map';
import {
  DepositAddressesSchema,
  SupportedDepositTokensSchema,
  TransfersSchema,
  type WireExecution,
  type WireWallet,
  type WireWithdrawal,
  WithdrawAssetsSchema,
} from './wire';

/** How a wait is bounded. */
export type WaitOptions = {
  /** How long to wait in all, in milliseconds: above 0, at most 86 400 000. Defaults to one hour. */
  timeoutMs?: number;
  /** Ends the wait early: it rejects with the signal's reason. */
  signal?: AbortSignal;
};

const TX_HASH_PATTERN = /^0x[0-9a-fA-F]{64}$/;
const DEFAULT_WAIT_MS = 3_600_000;
const MAX_WAIT_MS = 86_400_000;
const DEFAULT_POLL_MS = 10_000;

/** What {@link FundsClient.withdraw} takes. */
export type WithdrawInput = {
  /** Where the money goes: an asset from `listWithdrawAssets`, or its `assetId`. */
  asset: BridgeAsset | string;
  /** How much USDC leaves the trading wallet, such as `'25'` or `'2.5'`: at most 6 decimals. */
  amount: string;
  /** Who receives it, on the asset's chain. */
  recipient: string;
};

const AMOUNT_PATTERN = /^\d+(\.\d{1,6})?$/;
const USDC_DECIMALS = 6;

/** A check that failed before anything was created or sent. */
function refused(message: string, code?: string): XoError {
  return withLanded(
    new UserInputError(
      `${message}. Nothing was sent`,
      code === undefined ? {} : { code },
    ),
    false,
  );
}

/** An answer from the bridge that the SDK will not send money on. */
function untrusted(message: string): XoError {
  return withLanded(
    new XoError(`${message}. Nothing was sent: report it`, {
      code: 'unexpected_response',
      service: 'backend',
    }),
    false,
  );
}

const MFA_CODES = new Set(['mfa_required', 'mfa_invalid']);

/** A withdrawal's USDC transfer on XO, as {@link FundsClientOptions.readSend} reads it. */
export interface SentUsdc {
  /** The withdraw address it went to. */
  to: Address;
  /** Micro-USDC. */
  amount: bigint;
  /** The block's time, in seconds. */
  timestamp: number;
  /** Where it sits on XO: its block, and its log's index in that block. */
  blockNumber: bigint;
  logIndex: number;
}

/** A USDC transfer into a withdraw address, where it sits on XO. */
export interface SendInto {
  blockNumber: bigint;
  logIndex: number;
  amount: bigint;
  /** The XO transaction of the send; absent when the node did not say. */
  transactionHash?: Hex;
}

/**
 * How far back, in XO blocks, a withdrawal's lookup counts earlier sends to the same withdraw
 * address: about 25 hours at 1.8 s a block, under the node's 100 000-block `eth_getLogs` cap. The
 * bridge sweeps a send within minutes, so any send older than this is long matched.
 */
const SEND_WINDOW_BLOCKS = 50_000n;

/**
 * The same window in time, with margin (2 s a block): an execution the bridge created before it
 * sweeps a send older than any the lookup counts, so its block is never read on chain.
 */
const SEND_WINDOW_MS = Number(SEND_WINDOW_BLOCKS) * 2_000;

/** Whether `e` was created before the window that ends at `sentAt` (seconds). Unknown: no. */
function createdBeforeWindow(
  e: { created_at?: string },
  sentAt: number,
): boolean {
  const created = e.created_at === undefined ? NaN : Date.parse(e.created_at);
  return Number.isFinite(created) && created < sentAt * 1000 - SEND_WINDOW_MS;
}

const REVERTED_REASON =
  'The USDC transfer reverted on XO, so nothing left your wallet';

export interface FundsClientOptions {
  env: EnvironmentConfig;
  /** The SDK transport. Bridge calls go to the backend's `/api/bridge` routes. */
  transport: Transport;
  /** Reject answer fields the schemas do not know (contract tests). */
  strict: boolean;
  /** The trading wallet: where deposits land and withdrawals leave from. */
  trader: () => Promise<Address>;
  /** The trading wallet's USDC, in micro-USDC. */
  usdcBalance: () => Promise<bigint>;
  /** Sends USDC from the trading wallet once and waits for it to be mined. */
  sendUsdc: (to: Address, amount: string) => Promise<TxResult>;
  /**
   * The trading wallet's USDC transfer in the XO transaction `txHash`: `'reverted'` when it
   * reverted; undefined when it is not mined yet, or moved no USDC from the trading wallet.
   */
  readSend: (txHash: Hex) => Promise<SentUsdc | 'reverted' | undefined>;
  /** The XO block of the mined transaction `txHash`; undefined when it is not mined. */
  blockOf: (txHash: Hex) => Promise<bigint | undefined>;
  /** USDC transfers into `to` on XO, in blocks `fromBlock` to `toBlock`. */
  sendsTo: (
    to: Address,
    fromBlock: bigint,
    toBlock: bigint,
  ) => Promise<SendInto[]>;
  /** How often a wait reads, in milliseconds. */
  pollMs?: number;
}

/**
 * The engine behind the deposit and withdrawal members of the secure client.
 *
 * Internal: no entry of the package exports it.
 */
export class FundsClient {
  readonly #o: FundsClientOptions;
  #depositAddresses: Promise<DepositAddress[]> | undefined;

  constructor(o: FundsClientOptions) {
    this.#o = o;
  }

  /**
   * One call to the backend's bridge routes. `auth: 'none'` for the public asset lists. A
   * withdrawal address is asked for once, never retried (`retry: 'none'`).
   */
  async #request<T>(
    method: 'GET' | 'POST',
    path: string,
    schema: DualSchema<T>,
    o: {
      auth: 'backend' | 'none';
      query?: Record<string, string>;
      body?: Record<string, unknown>;
      retry?: 'read' | 'none';
      call?: CallOptions | undefined;
    },
  ): Promise<T> {
    const raw = await this.#o.transport.request({
      service: 'backend',
      method,
      path,
      auth: o.auth,
      ...(o.query === undefined ? {} : { query: o.query }),
      ...(o.body === undefined ? {} : { body: o.body }),
      ...(o.retry === undefined ? {} : { retry: o.retry }),
      ...(o.call === undefined ? {} : { call: o.call }),
    });
    return parseResponse(schema, raw, {
      strict: this.#o.strict,
      service: 'backend',
      path,
    });
  }

  /** USDC.e on XO, as the bridge names it. */
  #xoUsdc(): { chainType: string; chainId: string; token: string } {
    const { env } = this.#o;
    return {
      chainType: 'ethereum',
      chainId: String(env.chainId),
      token: env.contracts.usdc,
    };
  }

  /** The tokens and chains a deposit can be sent from. */
  async listDepositAssets(call?: CallOptions): Promise<BridgeAsset[]> {
    const raw = await this.#request(
      'GET',
      '/api/bridge/deposit-assets',
      SupportedDepositTokensSchema,
      { auth: 'none', call },
    );
    return depositAssetsOf(raw, this.#o.env.chainId);
  }

  /**
   * The trading wallet's deposit addresses, one per chain family. They do not change, so the
   * first answer is kept for the life of the client; a failed read is not.
   */
  fetchDepositAddresses(call?: CallOptions): Promise<DepositAddress[]> {
    if (this.#depositAddresses === undefined) {
      const read = this.#readDepositAddresses(call);
      this.#depositAddresses = read;
      read.catch(() => {
        if (this.#depositAddresses === read) {
          this.#depositAddresses = undefined;
        }
      });
    }
    return this.#depositAddresses;
  }

  async #readDepositAddresses(call?: CallOptions): Promise<DepositAddress[]> {
    const xo = this.#xoUsdc();
    const trader = await this.#o.trader();
    const raw = await this.#request(
      'GET',
      '/api/bridge/deposit-addresses',
      DepositAddressesSchema,
      { auth: 'backend', call },
    );
    const wrong = raw.data.find(
      (w) =>
        w.recipient_address.toLowerCase() !== trader.toLowerCase() ||
        w.destination_chain_type !== xo.chainType ||
        w.destination_chain_id !== xo.chainId ||
        w.destination_token_address.toLowerCase() !== xo.token.toLowerCase(),
    );
    if (wrong !== undefined) {
      throw new XoError(
        'The bridge gave a deposit address that does not deliver USDC to your trading wallet on XO: use none of them, and report it',
        { code: 'unexpected_response', service: 'backend' },
      );
    }
    return raw.data.map((w) => ({
      chainFamily: mapChainType(w.chain_type),
      address: w.address,
    }));
  }

  /** The tokens and chains a withdrawal can deliver. */
  async listWithdrawAssets(call?: CallOptions): Promise<BridgeAsset[]> {
    return withdrawAssetsOf((await this.#withdrawAssets(call)).destinations);
  }

  /** The bridge's withdrawal sources (XO's USDC among them) and destinations. */
  #withdrawAssets(call?: CallOptions) {
    return this.#request(
      'GET',
      '/api/bridge/withdraw-assets',
      WithdrawAssetsSchema,
      { auth: 'none', call },
    );
  }

  async #resolveAsset(asset: BridgeAsset | string): Promise<BridgeAsset> {
    const id = typeof asset === 'string' ? asset : asset?.assetId;
    if (typeof id !== 'string' || parseAssetId(id) === undefined) {
      throw refused(
        'asset must be an asset from listWithdrawAssets, or its assetId (<chainFamily>:<chainId>:<tokenAddress>)',
      );
    }
    const wanted = parseAssetId(id);
    const found = (await this.listWithdrawAssets()).find(
      (a) =>
        a.chainFamily === wanted?.chainFamily &&
        a.chainId === wanted.chainId &&
        a.tokenAddress === wanted.tokenAddress,
    );
    if (found === undefined) {
      throw refused(`${id} is not an asset a withdrawal can deliver`);
    }
    return found;
  }

  /** The smallest withdrawal the bridge forwards from XO, in micro-USDC; undefined when unlisted. */
  async #minimumMicro(): Promise<bigint | undefined> {
    const { env } = this.#o;
    const raw = (await this.#withdrawAssets()).sources;
    const usdc = env.contracts.usdc.toLowerCase();
    for (const token of raw.data) {
      for (const chain of token.chains) {
        if (
          chain.chain_id === String(env.chainId) &&
          chain.token_address.toLowerCase() === usdc
        ) {
          return parseUnits(
            String(chain.minimum_deposit_amount_usd),
            USDC_DECIMALS,
          );
        }
      }
    }
    return undefined;
  }

  /**
   * Checks everything that can be checked before the bridge makes a withdrawal address. The
   * backend checks the recipient with the bridge when it makes the address.
   */
  async #checkWithdrawal(input: WithdrawInput): Promise<{
    asset: BridgeAsset;
    amount: string;
    micro: bigint;
    recipient: string;
  }> {
    const { amount } = input;
    if (typeof amount !== 'string' || !AMOUNT_PATTERN.test(amount)) {
      throw refused(
        'amount must be a positive USDC amount with at most 6 decimals, such as "25" or "2.5"',
      );
    }
    const micro = parseUnits(amount, USDC_DECIMALS);
    if (micro <= 0n) {
      throw refused('amount must be above 0');
    }
    const asset = await this.#resolveAsset(input.asset);
    let recipient = input.recipient;
    if (typeof recipient !== 'string' || recipient.trim() === '') {
      throw refused("recipient must be an address on the asset's chain");
    }
    if (asset.chainFamily === 'evm') {
      if (!isAddress(recipient, { strict: false })) {
        throw refused(
          `recipient must be an EVM address (0x and 40 hex digits) for ${asset.symbol} on ${asset.chain}`,
        );
      }
      recipient = getAddress(recipient);
    } else if (isAddress(recipient, { strict: false })) {
      throw refused(
        `recipient is an EVM address, but ${asset.symbol} on ${asset.chain} is not on an EVM chain`,
      );
    }
    const balance = await this.#o.usdcBalance();
    if (micro > balance) {
      throw refused(
        `The trading wallet holds less USDC than the ${amount} to withdraw`,
        'insufficient_balance',
      );
    }
    const minimum = await this.#minimumMicro();
    if (minimum === undefined) {
      throw withLanded(
        new XoError(
          "The bridge does not list XO's USDC as a withdrawal source right now, so a withdrawal could not be delivered. Nothing was sent: try again later",
          { code: 'bridge_not_available', service: 'backend' },
        ),
        false,
      );
    }
    if (micro < minimum) {
      throw refused(
        `The smallest withdrawal is ${Number(minimum) / 10 ** USDC_DECIMALS} USDC`,
        'amount_out_of_range',
      );
    }
    return { asset, amount, micro, recipient };
  }

  /** The one ethereum wallet the bridge made on XO for this withdrawal, checked. */
  #intentOf(
    wallets: WireWallet[],
    asset: BridgeAsset,
    recipient: string,
    trader: Address,
  ): Address {
    const evm = wallets.filter((w) => w.chain_type === 'ethereum');
    if (evm.length !== 1 || evm[0] === undefined) {
      throw untrusted(
        `The bridge gave ${evm.length} withdrawal addresses on XO, not one`,
      );
    }
    const wallet = evm[0];
    // The bridge lower-cases the EVM addresses it echoes, and only those: an EVM address is the
    // same in any case, a base58 one (Solana) is not.
    const same = (a: string, b: string) =>
      asset.chainFamily === 'evm'
        ? a.toLowerCase() === b.toLowerCase()
        : a === b;
    if (
      !same(wallet.recipient_address, recipient) ||
      wallet.destination_chain_type !== chainTypeOf(asset.chainFamily) ||
      wallet.destination_chain_id !== asset.chainId ||
      !same(wallet.destination_token_address, asset.tokenAddress) ||
      (wallet.action_type !== undefined && wallet.action_type !== 'withdraw')
    ) {
      throw untrusted(
        'The bridge gave a withdrawal address that does not deliver what was asked, where it was asked',
      );
    }
    if (!isAddress(wallet.address, { strict: false })) {
      throw untrusted(
        'The bridge gave a withdrawal address that is not an address',
      );
    }
    const intent = getAddress(wallet.address);
    const usdc = getAddress(this.#o.env.contracts.usdc);
    if (intent === usdc || intent === getAddress(trader)) {
      throw untrusted(
        'The bridge gave the USDC contract or your own wallet as the withdrawal address',
      );
    }
    return intent;
  }

  /**
   * Withdraws: checks the request, has the bridge make the withdrawal address on XO for the
   * destination, checks that address, and sends the USDC there once.
   */
  async withdraw(
    input: WithdrawInput,
  ): Promise<{ transfer: BridgeTransfer; tx: TxResult }> {
    let intent: Address;
    let checked: {
      asset: BridgeAsset;
      amount: string;
      micro: bigint;
      recipient: string;
    };
    try {
      checked = await this.#checkWithdrawal(input);
      const trader = await this.#o.trader();
      const raw = await this.#withdrawAddress(checked.asset, checked.recipient);
      intent = this.#intentOf(
        raw.data,
        checked.asset,
        checked.recipient,
        trader,
      );
    } catch (error) {
      throw error instanceof XoError ? withLanded(error, false) : error;
    }
    let tx: TxResult;
    try {
      tx = await this.#o.sendUsdc(intent, checked.amount);
    } catch (error) {
      if (
        error instanceof XoError &&
        error.code !== undefined &&
        MFA_CODES.has(error.code)
      ) {
        throw withLanded(
          new XoError(
            'This account has two-factor authentication on withdrawals, which the SDK does not support yet: withdraw from the XO app. Nothing was sent',
            { code: 'mfa_not_supported', service: 'sponsor', cause: error },
          ),
          false,
        );
      }
      throw error;
    }
    const { asset, recipient } = checked;
    const reverted = tx.status === 'reverted';
    return {
      tx,
      transfer: {
        transferId: tx.txHash,
        direction: 'withdraw',
        status: reverted ? 'FAILED' : 'PENDING',
        amountUsd: null,
        receivedAmount: null,
        source: {
          chain: null,
          chainId: String(this.#o.env.chainId),
          tokenAddress: this.#o.env.contracts.usdc.toLowerCase(),
          address: null,
          transactionHash: tx.txHash,
        },
        destination: {
          chain: asset.chain,
          chainId: asset.chainId,
          tokenAddress: asset.tokenAddress,
          address: recipient,
          transactionHash: null,
        },
        failureReason: reverted ? REVERTED_REASON : null,
        createdAt: null,
        updatedAt: null,
      },
    };
  }

  /**
   * Asks the backend for the withdrawal address. A recipient the bridge cannot deliver to is
   * refused (`invalid_input`); nothing was made or sent.
   */
  async #withdrawAddress(asset: BridgeAsset, recipient: string) {
    try {
      return await this.#request(
        'POST',
        '/api/bridge/withdraw-address',
        DepositAddressesSchema,
        {
          auth: 'backend',
          body: {
            chainType: chainTypeOf(asset.chainFamily),
            chainId: asset.chainId,
            tokenAddress: asset.tokenAddress,
            recipient,
          },
          retry: 'none',
        },
      );
    } catch (error) {
      if (
        error instanceof RequestRejectedError &&
        error.status === 400 &&
        error.code === 'recipient_invalid'
      ) {
        throw refused(
          `The bridge cannot deliver ${asset.symbol} on ${asset.chain} to that recipient`,
        );
      }
      throw error;
    }
  }

  /**
   * The bridge's records of the account's deposits, or of its withdrawals: its executions, and
   * for withdrawals its withdrawal rows too. None when the bridge does not know the account.
   */
  async #transfers(
    direction: BridgeDirection,
    call?: CallOptions,
  ): Promise<{ executions: WireExecution[]; withdrawals: WireWithdrawal[] }> {
    const raw = await this.#request(
      'GET',
      '/api/bridge/transfers',
      TransfersSchema,
      { auth: 'backend', query: { action: direction }, call },
    );
    return {
      executions: raw.executions?.data ?? [],
      withdrawals: raw.withdrawals?.data ?? [],
    };
  }

  async #deposits(call?: CallOptions): Promise<BridgeTransfer[]> {
    return (await this.#transfers('deposit', call)).executions.map((row) =>
      mapExecution(row, 'deposit'),
    );
  }

  /**
   * The account's withdrawals, each under the XO transaction that funded it, the id
   * {@link withdraw} returned. The bridge records only its own sweep out of the withdraw
   * address, so each sweep is paired with the send into that address it moved on (see
   * {@link #fundingSends}). A sweep no send can be found for keeps the bridge's id.
   */
  async #withdrawals(call?: CallOptions): Promise<BridgeTransfer[]> {
    const { withdrawals, executions } = await this.#transfers('withdraw', call);
    const funding = await this.#fundingSends(executions);
    return withdrawals.map((raw) => {
      const transfer = mapWithdrawal(raw);
      const sweep = transfer.source.transactionHash?.toLowerCase();
      const sent = sweep === undefined ? undefined : funding.get(sweep);
      return sent === undefined
        ? transfer
        : {
            ...transfer,
            transferId: sent,
            source: { ...transfer.source, transactionHash: sent },
          };
    });
  }

  /**
   * The XO send each sweep of `executions` moved on, by sweep hash (lower case). Per withdraw
   * address, sends and sweeps of the same amount are paired in chain order, as
   * {@link #executionOf} pairs them: each sweep takes the oldest send of its amount not yet
   * swept, mined before it. Sends are read in the {@link SEND_WINDOW_BLOCKS} before each sweep.
   */
  async #fundingSends(executions: WireExecution[]): Promise<Map<string, Hex>> {
    const chainId = String(this.#o.env.chainId);
    const byWallet = new Map<
      string,
      { to: Address; sweeps: WireExecution[] }
    >();
    for (const e of executions) {
      const wallet = e.deposit_wallet?.address;
      if (
        wallet === undefined ||
        !isAddress(wallet, { strict: false }) ||
        e.source_chain_id !== chainId ||
        !TX_HASH_PATTERN.test(e.transaction_hash)
      ) {
        continue;
      }
      const key = wallet.toLowerCase();
      const group = byWallet.get(key) ?? { to: wallet as Address, sweeps: [] };
      group.sweeps.push(e);
      byWallet.set(key, group);
    }
    const funding = new Map<string, Hex>();
    await Promise.all(
      [...byWallet.values()].map(async ({ to, sweeps }) => {
        const mined = (
          await Promise.all(
            sweeps.map(async (e) => ({
              e,
              block: await this.#o.blockOf(e.transaction_hash as Hex),
            })),
          )
        )
          .filter(
            (s): s is { e: WireExecution; block: bigint } =>
              s.block !== undefined,
          )
          .sort((a, b) => (a.block < b.block ? -1 : a.block > b.block ? 1 : 0));
        if (mined.length === 0) {
          return;
        }
        // The blocks to read: the window before each sweep, merged where they overlap, each
        // range at most one window long (the node caps a log query's span).
        const ranges: Array<[bigint, bigint]> = [];
        for (const { block } of mined) {
          const from =
            block > SEND_WINDOW_BLOCKS ? block - SEND_WINDOW_BLOCKS : 0n;
          const last = ranges[ranges.length - 1];
          if (last !== undefined && from <= last[1]) {
            last[1] = block;
          } else {
            ranges.push([from, block]);
          }
        }
        const chunks = ranges.flatMap(([from, toBlock]) => {
          const out: Array<[bigint, bigint]> = [];
          for (
            let start = from;
            start <= toBlock;
            start += SEND_WINDOW_BLOCKS + 1n
          ) {
            const end = start + SEND_WINDOW_BLOCKS;
            out.push([start, end < toBlock ? end : toBlock]);
          }
          return out;
        });
        const sends = (
          await Promise.all(
            chunks.map(([from, toBlock]) => this.#o.sendsTo(to, from, toBlock)),
          )
        )
          .flat()
          .sort((a, b) =>
            a.blockNumber !== b.blockNumber
              ? a.blockNumber < b.blockNumber
                ? -1
                : 1
              : a.logIndex - b.logIndex,
          );
        const used = new Set<SendInto>();
        for (const { e, block } of mined) {
          const send = sends.find(
            (s) =>
              !used.has(s) &&
              s.blockNumber < block &&
              s.amount.toString() === e.source_amount_base_unit,
          );
          if (send === undefined) {
            continue;
          }
          used.add(send);
          if (send.transactionHash !== undefined) {
            funding.set(e.transaction_hash.toLowerCase(), send.transactionHash);
          }
        }
      }),
    );
    return funding;
  }

  /**
   * The bridge's execution of the withdrawal funded by `sent`. The bridge reuses a withdraw
   * address for every withdrawal to the same recipient and token, and records only its own
   * sweep out of it (an XO transaction too), so sends and sweeps of the same amount are paired
   * in chain order: the k-th send not yet swept when `sent` was mined takes the k-th sweep mined
   * after it. A sweep is never shared, and never one mined before the send.
   */
  async #executionOf(
    sent: SentUsdc,
    executions: WireExecution[],
  ): Promise<WireExecution | undefined> {
    const chainId = String(this.#o.env.chainId);
    const amount = sent.amount.toString();
    const from =
      sent.blockNumber > SEND_WINDOW_BLOCKS
        ? sent.blockNumber - SEND_WINDOW_BLOCKS
        : 0n;
    const sameAmount = executions.filter((e) => {
      const wallet = e.deposit_wallet?.address;
      return (
        wallet !== undefined &&
        isAddress(wallet, { strict: false }) &&
        isAddressEqual(wallet, sent.to) &&
        e.source_chain_id === chainId &&
        e.source_amount_base_unit === amount &&
        TX_HASH_PATTERN.test(e.transaction_hash) &&
        !createdBeforeWindow(e, sent.timestamp)
      );
    });
    const [sweeps, sends] = await Promise.all([
      Promise.all(
        sameAmount.map(async (e) => ({
          e,
          block: await this.#o.blockOf(e.transaction_hash as Hex),
        })),
      ),
      this.#o.sendsTo(sent.to, from, sent.blockNumber),
    ]);
    const mined = sweeps.filter(
      (s): s is { e: WireExecution; block: bigint } => s.block !== undefined,
    );
    const earlierSends = sends.filter(
      (s) =>
        s.amount === sent.amount &&
        (s.blockNumber < sent.blockNumber ||
          (s.blockNumber === sent.blockNumber && s.logIndex < sent.logIndex)),
    ).length;
    const sweptBefore = mined.filter(
      (s) => s.block >= from && s.block <= sent.blockNumber,
    ).length;
    const after = mined
      .filter((s) => s.block > sent.blockNumber)
      .sort((a, b) => (a.block < b.block ? -1 : a.block > b.block ? 1 : 0));
    return after[Math.max(0, earlierSends - sweptBefore)]?.e;
  }

  /** The account's deposits and withdrawals the bridge knows of, newest first. */
  async listTransfers(
    request: { direction?: BridgeDirection } = {},
    call?: CallOptions,
  ): Promise<BridgeTransfer[]> {
    const { direction } = request;
    if (
      direction !== undefined &&
      direction !== 'deposit' &&
      direction !== 'withdraw'
    ) {
      throw new UserInputError('direction must be "deposit" or "withdraw"');
    }
    const [deposits, withdrawals] = await Promise.all([
      direction === 'withdraw' ? [] : this.#deposits(call),
      direction === 'deposit' ? [] : this.#withdrawals(call),
    ]);
    return [...deposits, ...withdrawals].sort((a, b) =>
      (b.createdAt ?? '').localeCompare(a.createdAt ?? ''),
    );
  }

  /**
   * One transfer. A withdrawal's id is its XO transaction hash, and reads `PENDING` until the
   * bridge has a record of it. Any other id is a deposit's, and one the bridge does not know
   * fails with `not_found`.
   */
  async fetchTransfer(
    request: { transferId: string },
    call?: CallOptions,
  ): Promise<BridgeTransfer> {
    const id = request?.transferId;
    if (typeof id !== 'string' || id === '') {
      throw new UserInputError(
        'transferId must be the id of a deposit or a withdrawal',
      );
    }
    if (TX_HASH_PATTERN.test(id)) {
      // A withdrawal shows up in either list of the bridge, keyed by the XO transfer that
      // funded it: the withdrawals, and the executions of withdraw addresses (which the XO
      // website follows). The withdrawal row wins; an execution is read as the withdrawal.
      const sameTx = (hash: string) => (t: BridgeTransfer) =>
        t.source.transactionHash?.toLowerCase() === hash.toLowerCase();
      const read = await this.#transfers('withdraw', call);
      const rawExecutions = read.executions;
      const withdrawals = read.withdrawals.map(mapWithdrawal);
      const executions = rawExecutions.map((row) =>
        mapExecution(row, 'withdraw'),
      );
      const row = withdrawals.find(sameTx(id));
      if (row !== undefined) {
        return row;
      }
      const execution = executions.find(sameTx(id));
      if (execution !== undefined) {
        return { ...execution, transferId: id };
      }
      // The bridge records its own sweep out of the withdraw address, not this transfer into
      // it: find the sweep from what this transfer moved, and report it under this id.
      const sent = await this.#o.readSend(id as Hex);
      if (sent === 'reverted') {
        return {
          ...this.#notSeenYet(id),
          status: 'FAILED',
          failureReason: REVERTED_REASON,
        };
      }
      const sweep =
        sent === undefined
          ? undefined
          : await this.#executionOf(sent, rawExecutions);
      if (sweep === undefined) {
        return this.#notSeenYet(id);
      }
      const found =
        withdrawals.find(sameTx(sweep.transaction_hash)) ??
        mapExecution(sweep, 'withdraw');
      return {
        ...found,
        transferId: id,
        source: { ...found.source, transactionHash: id },
      };
    }
    const found = (await this.#deposits(call)).find((t) => t.transferId === id);
    if (found === undefined) {
      throw new XoError(`The bridge has no deposit ${id}`, {
        code: 'not_found',
        service: 'backend',
      });
    }
    return found;
  }

  #notSeenYet(txHash: string): BridgeTransfer {
    const { env } = this.#o;
    return {
      transferId: txHash,
      direction: 'withdraw',
      status: 'PENDING',
      amountUsd: null,
      receivedAmount: null,
      source: {
        chain: null,
        chainId: String(env.chainId),
        tokenAddress: env.contracts.usdc.toLowerCase(),
        address: null,
        transactionHash: txHash,
      },
      destination: {
        chain: null,
        chainId: null,
        tokenAddress: null,
        address: null,
        transactionHash: null,
      },
      failureReason: null,
      createdAt: null,
      updatedAt: null,
    };
  }

  /** Reads a transfer until it is final (`COMPLETE`, `FAILED` or `REFUNDED`). */
  async waitForTransfer(
    request: { transferId: string },
    options: WaitOptions = {},
  ): Promise<BridgeTransfer> {
    const timeoutMs = options.timeoutMs ?? DEFAULT_WAIT_MS;
    if (
      typeof timeoutMs !== 'number' ||
      !Number.isFinite(timeoutMs) ||
      timeoutMs <= 0 ||
      timeoutMs > MAX_WAIT_MS
    ) {
      throw new UserInputError(
        `timeoutMs must be above 0 and at most ${MAX_WAIT_MS}`,
      );
    }
    const { signal } = options;
    const pollMs = this.#o.pollMs ?? DEFAULT_POLL_MS;
    const deadline = Date.now() + timeoutMs;
    let last: BridgeTransfer | undefined;
    for (;;) {
      signal?.throwIfAborted();
      last = await this.fetchTransfer(request);
      if (isFinal(last.status)) {
        return last;
      }
      const left = deadline - Date.now();
      if (left <= 0) {
        break;
      }
      await sleep(Math.min(pollMs, left), signal);
    }
    throw withLanded(
      new TimeoutError(
        `Transfer ${request.transferId} was not final after ${timeoutMs} ms: its last status was ${last.status}. Nothing was cancelled or sent, and it goes on: read it with fetchBridgeTransfer, or wait again`,
        { code: 'bridge_wait_timeout', service: 'sdk' },
      ),
      false,
    );
  }
}
