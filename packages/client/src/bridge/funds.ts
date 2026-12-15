// Deposits and withdrawals through Unifold. Unifold's shapes stay in wire.ts and map.ts; every
// method here returns the models of models/funds.ts.
import type { Address } from 'viem';
import type { TxResult } from '../account/chain';
import type { EnvironmentConfig } from '../core/env';
import { XoError } from '../core/errors';
import type { CallOptions } from '../core/requestOptions';
import { type DualSchema, parseResponse } from '../core/schema';
import type { Transport } from '../core/transport';
import type { BridgeAsset, DepositAddress } from '../models/funds';
import { depositAssetsOf, mapChainType } from './map';
import { DepositAddressesSchema, SupportedDepositTokensSchema } from './wire';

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
}
