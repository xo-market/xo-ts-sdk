// The bridge's answers, as the XO backend's `/api/bridge` routes pass them through (checked live
// on 2026-12-15 and 2026-12-16). These shapes stay inside the SDK: `map.ts` turns them into the
// models of `models/funds.ts`.
import { z } from 'zod';
import {
  defineSchema,
  type EnumFactory,
  nullableSchema,
  type ObjFactory,
  schemaObject,
} from '../core/schema';

/** The bridge's execution statuses. */
export const EXECUTION_STATUSES = [
  'pending',
  'waiting',
  'delayed',
  'succeeded',
  'failed',
  'refunded',
] as const;

// Display fields the SDK does not map: any of them may be null or left out.
const iconUrls = (obj: ObjFactory) =>
  z.array(obj({ url: z.string(), format: z.string() })).nullish();

export interface WireWallet {
  id: string;
  chain_type: string;
  address_type?: string | null;
  address: string;
  destination_chain_type: string;
  destination_chain_id: string;
  destination_token_address: string;
  recipient_address: string;
  is_primary?: boolean;
  is_transit_wallet?: boolean;
  action_type?: string;
}

export interface WireDepositAddresses {
  user_id?: string;
  external_user_id?: string;
  data: WireWallet[];
}

export const DepositAddressesSchema = defineSchema<WireDepositAddresses>(
  (obj) =>
    obj({
      user_id: z.string().optional(),
      external_user_id: z.string().optional(),
      data: z.array(
        obj({
          id: z.string(),
          chain_type: z.string(),
          address_type: z.string().nullish(),
          address: z.string(),
          destination_chain_type: z.string(),
          destination_chain_id: z.string(),
          destination_token_address: z.string(),
          recipient_address: z.string(),
          is_primary: z.boolean().optional(),
          is_transit_wallet: z.boolean().optional(),
          action_type: z.string().optional(),
        }),
      ),
    }),
);

export interface WireDepositChain {
  chain_id: string;
  chain_name: string;
  network: string;
  chain_type: string;
  token_address: string;
  decimals: number;
  estimated_price_impact_percent: number;
  max_slippage_percent: number;
  estimated_processing_time: number | null;
  minimum_deposit_amount_usd: number;
}

export interface WireToken<C> {
  symbol: string;
  currency: string;
  name: string;
  is_stablecoin?: boolean | null;
  chains: C[];
}

export interface WireDestinationChain {
  chain_id: string;
  chain_name: string;
  network: string;
  chain_type: string;
  token_address: string;
  decimals: number;
}

const tokenFields = (obj: ObjFactory) => ({
  symbol: z.string(),
  currency: z.string(),
  name: z.string(),
  icon_url: z.string().nullish(),
  icon_urls: iconUrls(obj),
  is_stablecoin: z.boolean().nullish(),
  stablecoin_fiat_currency: z.string().nullish(),
});

const chainFields = (obj: ObjFactory) => ({
  chain_id: z.string(),
  chain_name: z.string(),
  network: z.string(),
  chain_type: z.string(),
  token_address: z.string(),
  decimals: z.number(),
  icon_url: z.string().nullish(),
  icon_urls: iconUrls(obj),
});

export const SupportedDepositTokensSchema = defineSchema<{
  data: WireToken<WireDepositChain>[];
}>((obj) =>
  obj({
    data: z.array(
      obj({
        ...tokenFields(obj),
        is_newly_added: z.boolean().optional(),
        chains: z.array(
          obj({
            ...chainFields(obj),
            estimated_price_impact_percent: z.number(),
            max_slippage_percent: z.number(),
            estimated_processing_time: z.number().nullable(),
            minimum_deposit_amount_usd: z.number(),
          }),
        ),
      }),
    ),
  }),
);

export const SupportedDestinationTokensSchema = defineSchema<{
  data: WireToken<WireDestinationChain>[];
}>((obj) =>
  obj({
    data: z.array(
      obj({ ...tokenFields(obj), chains: z.array(obj(chainFields(obj))) }),
    ),
  }),
);

export interface WireExecution {
  id: string;
  transaction_hash: string;
  recipient_address: string;
  source_chain_id: string;
  source_token_address: string;
  destination_chain_id: string;
  destination_token_address: string;
  source_amount_base_unit: string;
  source_amount_usd?: string;
  /** Null while a swap is in flight (seen live). */
  destination_amount_base_unit?: string | null;
  destination_amount_usd?: string | null;
  created_at?: string;
  updated_at?: string;
  /** Null while the delivery is in flight (seen live). */
  destination_transaction_hashes?: string[] | null;
  status: string;
  failure_reason: string | null;
  destination_token_metadata?: { decimals?: number | null } | null;
  /** The address the execution moved funds out of: a withdrawal's withdraw address. */
  deposit_wallet?: { address: string };
}

const tokenMetadata = (obj: ObjFactory) =>
  obj({
    icon_url: z.string().nullish(),
    icon_urls: iconUrls(obj),
    decimals: z.number().nullish(),
  }).nullish();

const execution = (obj: ObjFactory, enumOf: EnumFactory) =>
  obj({
    id: z.string(),
    project_id: z.string(),
    user_id: z.string(),
    deposit_wallet_id: z.string(),
    transaction_hash: z.string(),
    recipient_address: z.string(),
    source_chain_type: z.string(),
    source_chain_id: z.string(),
    source_token_address: z.string(),
    destination_chain_type: z.string(),
    destination_chain_id: z.string(),
    destination_token_address: z.string(),
    source_amount_base_unit: z.string(),
    source_amount_usd: z.string().optional(),
    destination_amount_base_unit: z.string().nullish(),
    destination_amount_usd: z.string().nullish(),
    created_at: z.string().optional(),
    updated_at: z.string().optional(),
    explorer_url: z.string(),
    destination_explorer_url: z.string().nullable(),
    destination_transaction_hashes: z.array(z.string()).nullish(),
    status: enumOf(EXECUTION_STATUSES),
    failure_reason: z.string().nullable(),
    source_token_metadata: tokenMetadata(obj),
    destination_token_metadata: tokenMetadata(obj),
    deposit_wallet: obj({
      chain_type: z.string(),
      address_type: z.string().nullable(),
      address: z.string(),
    }).optional(),
    source_currency: z.string().optional(),
    destination_currency: z.string().optional(),
    estimated_processing_time: z.number().nullish(),
    // Sent on withdraw executions (seen live 2026-12-16), not on deposit ones.
    action_type: z.string().optional(),
  });

export const ExecutionsSchema = defineSchema<{
  data: WireExecution[];
  total_count: number;
  has_more: boolean;
}>((obj, enumOf) =>
  obj({
    data: z.array(execution(obj, enumOf)),
    total_count: z.number(),
    has_more: z.boolean(),
  }),
);

export interface WireCryptoEnd {
  type: 'crypto';
  chain_id: string;
  chain_name: string | null;
  token_address: string;
  to_address?: string | null;
  transaction_hash: string | null;
  token_decimals: number | null;
}

export interface WireBankEnd {
  type: 'bank';
}

export interface WireWithdrawal {
  id: string;
  status: string;
  created_at: string;
  updated_at: string;
  amount: string | null;
  amount_usd: string | null;
  receipt: { final_amount: string | null; transaction_hash: string | null };
  source: WireCryptoEnd;
  destination: WireCryptoEnd | WireBankEnd;
  failure_reason: string | null;
}

const cryptoEnd = (obj: ObjFactory) =>
  obj({
    type: z.literal('crypto'),
    currency: z.string(),
    chain_type: z.string(),
    chain_id: z.string(),
    chain_name: z.string().nullable(),
    token_address: z.string(),
    to_address: z.string().nullish(),
    transaction_hash: z.string().nullable(),
    explorer_url: z.string().nullable(),
    token_icon_url: z.string().nullable(),
    token_decimals: z.number().nullable(),
  });

const bankEnd = (obj: ObjFactory) =>
  obj({
    type: z.literal('bank'),
    currency: z.string(),
    payment_rail: z.string(),
    offramp_account_id: z.string().nullable(),
    bank_name: z.string().optional(),
    account_number_last4: z.string().optional(),
  });

export const WithdrawalsSchema = defineSchema<{
  data: WireWithdrawal[];
  user_id: string;
}>((obj, enumOf) =>
  obj({
    data: z.array(
      obj({
        id: z.string(),
        status: enumOf(EXECUTION_STATUSES),
        created_at: z.string(),
        updated_at: z.string(),
        amount: z.string().nullable(),
        amount_usd: z.string().nullable(),
        receipt: obj({
          final_amount: z.string().nullable(),
          final_amount_usd: z.string().nullable(),
          transaction_hash: z.string().nullable(),
          explorer_url: z.string().nullable(),
        }),
        fees: obj({ platform_fee: z.string().nullable() }),
        source: cryptoEnd(obj),
        destination: z.union([cryptoEnd(obj), bankEnd(obj)]),
        failure_reason: z.string().nullable(),
      }),
    ),
    user_id: z.string(),
    external_user_id: z.string().optional(),
  }),
);

/** `GET /api/bridge/withdraw-assets`: where a withdrawal leaves from, and where it can go. */
export const WithdrawAssetsSchema = schemaObject<{
  sources: { data: WireToken<WireDepositChain>[] };
  destinations: { data: WireToken<WireDestinationChain>[] };
}>({
  sources: SupportedDepositTokensSchema,
  destinations: SupportedDestinationTokensSchema,
});

/**
 * `GET /api/bridge/transfers`: the bridge's executions and, for withdrawals, its withdrawal rows.
 * Either is null when the bridge has no record of the account yet.
 */
export const TransfersSchema = schemaObject<{
  executions: {
    data: WireExecution[];
    total_count: number;
    has_more: boolean;
  } | null;
  withdrawals: { data: WireWithdrawal[]; user_id: string } | null;
}>({
  executions: nullableSchema(ExecutionsSchema),
  withdrawals: nullableSchema(WithdrawalsSchema),
});
