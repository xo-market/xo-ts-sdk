// Deposits and withdrawals through Unifold. Unifold's shapes stay in wire.ts and map.ts; every
// method here returns the models of models/funds.ts.
import { type Address, getAddress, isAddress, parseUnits } from 'viem';
import type { TxResult } from '../account/chain';
import { withLanded } from '../account/internal';
import type { EnvironmentConfig } from '../core/env';
import { UserInputError, XoError } from '../core/errors';
import type { CallOptions } from '../core/requestOptions';
import { type DualSchema, parseResponse } from '../core/schema';
import type { Transport } from '../core/transport';
import type {
  BridgeAsset,
  BridgeTransfer,
  DepositAddress,
} from '../models/funds';
import {
  chainTypeOf,
  depositAssetsOf,
  mapChainType,
  parseAssetId,
  withdrawAssetsOf,
} from './map';
import {
  DepositAddressesSchema,
  SupportedDepositTokensSchema,
  SupportedDestinationTokensSchema,
  type UnifoldWallet,
  VerifyAddressSchema,
} from './wire';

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
      service: 'unifold',
    }),
    false,
  );
}

const MFA_CODES = new Set(['mfa_required', 'mfa_invalid']);

/**
 * The id Unifold keeps a user's addresses and history under: the XO account's Privy id, as the
 * XO app uses, so the SDK and the app share them; the trading wallet when the account has none.
 */
export function externalUserIdOf(
  privyId: string | null | undefined,
  trader: Address,
): string {
  return typeof privyId === 'string' && privyId !== '' ? privyId : trader;
}

export interface FundsClientOptions {
  env: EnvironmentConfig;
  /** The SDK transport. Unifold calls go to its `'unifold'` service. */
  transport: Transport;
  /** Reject answer fields the schemas do not know (contract tests). */
  strict: boolean;
  /** The trading wallet: where deposits land and withdrawals leave from. */
  trader: () => Promise<Address>;
  /** The Unifold user id ({@link externalUserIdOf}). */
  externalUserId: () => Promise<string>;
  /** The trading wallet's USDC, in micro-USDC. */
  usdcBalance: () => Promise<bigint>;
  /** Sends USDC from the trading wallet once and waits for it to be mined. */
  sendUsdc: (to: Address, amount: string) => Promise<TxResult>;
  /** How often a wait reads, in milliseconds. */
  pollMs?: number;
}

type Query = Record<string, string | undefined>;

/**
 * The engine behind the deposit and withdrawal members of the secure client.
 *
 * @internal
 */
export class FundsClient {
  readonly #o: FundsClientOptions;
  #depositAddresses: Promise<DepositAddress[]> | undefined;

  constructor(o: FundsClientOptions) {
    this.#o = o;
  }

  async #get<T>(
    path: string,
    schema: DualSchema<T>,
    query: Query,
    call?: CallOptions,
  ): Promise<T> {
    const raw = await this.#o.transport.request({
      service: 'unifold',
      method: 'GET',
      path,
      query,
      ...(call === undefined ? {} : { call }),
    });
    return parseResponse(schema, raw, {
      strict: this.#o.strict,
      service: 'unifold',
      path,
    });
  }

  async #post<T>(
    path: string,
    schema: DualSchema<T>,
    body: Record<string, unknown>,
    call?: CallOptions,
  ): Promise<T> {
    const raw = await this.#o.transport.request({
      service: 'unifold',
      method: 'POST',
      path,
      body,
      ...(call === undefined ? {} : { call }),
    });
    return parseResponse(schema, raw, {
      strict: this.#o.strict,
      service: 'unifold',
      path,
    });
  }

  /** USDC.e on XO, as Unifold names a destination. */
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
    const xo = this.#xoUsdc();
    const raw = await this.#get(
      '/v1/public/tokens/supported_deposit_tokens',
      SupportedDepositTokensSchema,
      {
        destination_token_address: xo.token,
        destination_chain_id: xo.chainId,
        destination_chain_type: xo.chainType,
      },
      call,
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
    const [externalUserId, trader] = await Promise.all([
      this.#o.externalUserId(),
      this.#o.trader(),
    ]);
    const raw = await this.#post(
      '/v1/public/deposit_addresses',
      DepositAddressesSchema,
      {
        external_user_id: externalUserId,
        destination_chain_type: xo.chainType,
        destination_chain_id: xo.chainId,
        destination_token_address: xo.token,
        recipient_address: trader,
      },
      call,
    );
    const wrong = raw.data.find(
      (w) => w.recipient_address.toLowerCase() !== trader.toLowerCase(),
    );
    if (wrong !== undefined) {
      throw new XoError(
        'The bridge gave a deposit address that does not deliver to your trading wallet: use none of them, and report it',
        { code: 'unexpected_response', service: 'unifold' },
      );
    }
    return raw.data.map((w) => ({
      chainFamily: mapChainType(w.chain_type),
      address: w.address,
    }));
  }

  /** The tokens and chains a withdrawal can deliver. */
  async listWithdrawAssets(call?: CallOptions): Promise<BridgeAsset[]> {
    const raw = await this.#get(
      '/v1/public/tokens/supported_destination_tokens',
      SupportedDestinationTokensSchema,
      { action_type: 'withdraw', source_chain_type: 'ethereum' },
      call,
    );
    return withdrawAssetsOf(raw);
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

  /** The smallest withdrawal Unifold forwards from XO, in micro-USDC; undefined when unlisted. */
  async #minimumMicro(): Promise<bigint | undefined> {
    const { env } = this.#o;
    const raw = await this.#get(
      '/v1/public/tokens/supported_deposit_tokens',
      SupportedDepositTokensSchema,
      { action_type: 'withdraw' },
    );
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

  /** Checks everything that can be checked before Unifold makes a withdrawal address. */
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
    }
    const verified = await this.#post(
      '/v1/public/addresses/verify',
      VerifyAddressSchema,
      {
        chain_type: chainTypeOf(asset.chainFamily),
        chain_id: asset.chainId,
        token_address: asset.tokenAddress,
        recipient_address: recipient,
      },
    );
    if (!verified.valid) {
      throw refused(
        `The bridge cannot deliver ${asset.symbol} on ${asset.chain} to that recipient (${verified.failure_code ?? 'invalid'})`,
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
    if (minimum !== undefined && micro < minimum) {
      throw refused(
        `The smallest withdrawal is ${Number(minimum) / 10 ** USDC_DECIMALS} USDC`,
        'amount_out_of_range',
      );
    }
    return { asset, amount, micro, recipient };
  }

  /** The one ethereum wallet Unifold made on XO for this withdrawal, checked. */
  #intentOf(
    wallets: UnifoldWallet[],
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
    // Unifold lower-cases what it echoes, so compare without case: two different addresses
    // or tokens on one chain never differ by case alone.
    const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
    if (
      !same(wallet.recipient_address, recipient) ||
      wallet.destination_chain_id !== asset.chainId ||
      !same(wallet.destination_token_address, asset.tokenAddress)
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
   * Withdraws: checks the request, has Unifold make the withdrawal address on XO for the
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
      const [externalUserId, trader] = await Promise.all([
        this.#o.externalUserId(),
        this.#o.trader(),
      ]);
      const raw = await this.#post(
        '/v1/public/deposit_addresses',
        DepositAddressesSchema,
        {
          external_user_id: externalUserId,
          action_type: 'withdraw',
          source_chain_type: 'ethereum',
          destination_chain_type: chainTypeOf(checked.asset.chainFamily),
          destination_chain_id: checked.asset.chainId,
          destination_token_address: checked.asset.tokenAddress,
          recipient_address: checked.recipient,
        },
      );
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
        failureReason: reverted
          ? 'The USDC transfer reverted on XO, so nothing left your wallet'
          : null,
        createdAt: null,
        updatedAt: null,
      },
    };
  }
}
