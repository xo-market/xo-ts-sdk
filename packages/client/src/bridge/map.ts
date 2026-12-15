// Turns Unifold's answers (wire.ts) into the SDK's models (models/funds.ts).
import { formatUnits } from 'viem';
import type { DecimalString } from '../core/types';
import type {
  BridgeAsset,
  BridgeDirection,
  BridgeLeg,
  BridgeTransfer,
  BridgeTransferStatus,
  ChainFamily,
} from '../models/funds';
import type {
  UnifoldDepositChain,
  UnifoldDestinationChain,
  UnifoldExecution,
  UnifoldToken,
  UnifoldWithdrawal,
} from './wire';

const STATUS: Record<string, BridgeTransferStatus> = {
  pending: 'PENDING',
  waiting: 'PENDING',
  delayed: 'DELAYED',
  succeeded: 'COMPLETE',
  failed: 'FAILED',
  refunded: 'REFUNDED',
};

/**
 * Unifold's execution status as the SDK's. A status Unifold adds later reads `PENDING`, never
 * final: the strict schema is what rejects it in contract tests.
 */
export function mapExecutionStatus(raw: string): BridgeTransferStatus {
  return STATUS[raw] ?? 'PENDING';
}

/** The statuses a wait ends on. */
export function isFinal(status: BridgeTransferStatus): boolean {
  return status === 'COMPLETE' || status === 'FAILED' || status === 'REFUNDED';
}

/** Unifold's `chain_type` as a chain family: `ethereum` is `evm`, the rest keep their name. */
export function mapChainType(raw: string): ChainFamily {
  return raw === 'ethereum' ? 'evm' : raw;
}

/** The chain type Unifold expects for a family. */
export function chainTypeOf(family: ChainFamily): string {
  return family === 'evm' ? 'ethereum' : family;
}

function normalToken(family: ChainFamily, address: string): string {
  return family === 'evm' ? address.toLowerCase() : address;
}

/** `<chainFamily>:<chainId>:<tokenAddress>`, an EVM address in lower case. */
export function toAssetId(
  family: ChainFamily,
  chainId: string,
  tokenAddress: string,
): string {
  return `${family}:${chainId}:${normalToken(family, tokenAddress)}`;
}

export function parseAssetId(
  id: string,
):
  | { chainFamily: ChainFamily; chainId: string; tokenAddress: string }
  | undefined {
  const parts = id.split(':');
  if (parts.length !== 3) {
    return undefined;
  }
  const [chainFamily, chainId, tokenAddress] = parts as [
    string,
    string,
    string,
  ];
  if (chainFamily === '' || chainId === '' || tokenAddress === '') {
    return undefined;
  }
  return {
    chainFamily,
    chainId,
    tokenAddress: normalToken(chainFamily, tokenAddress),
  };
}

function assetOf(
  token: UnifoldToken<unknown>,
  chain: UnifoldDestinationChain,
  minimumUsd: DecimalString | null,
  estimatedSeconds: number | null,
): BridgeAsset {
  const chainFamily = mapChainType(chain.chain_type);
  return {
    assetId: toAssetId(chainFamily, chain.chain_id, chain.token_address),
    symbol: token.symbol,
    name: token.name,
    chain: chain.network,
    chainId: chain.chain_id,
    chainFamily,
    tokenAddress: normalToken(chainFamily, chain.token_address),
    decimals: chain.decimals,
    minimumUsd,
    estimatedSeconds,
  };
}

/** What can be deposited: one asset per token and chain, XO's own chain left out. */
export function depositAssetsOf(
  raw: { data: UnifoldToken<UnifoldDepositChain>[] },
  xoChainId: number,
): BridgeAsset[] {
  return raw.data.flatMap((token) =>
    token.chains
      .filter((chain) => chain.chain_id !== String(xoChainId))
      .map((chain) =>
        assetOf(
          token,
          chain,
          String(chain.minimum_deposit_amount_usd) as DecimalString,
          chain.estimated_processing_time,
        ),
      ),
  );
}

/** Where a withdrawal can go: one asset per token and chain. */
export function withdrawAssetsOf(raw: {
  data: UnifoldToken<UnifoldDestinationChain>[];
}): BridgeAsset[] {
  return raw.data.flatMap((token) =>
    token.chains.map((chain) => assetOf(token, chain, null, null)),
  );
}

function decimalOf(
  baseUnits: string | null | undefined,
  decimals: number | null | undefined,
): DecimalString | null {
  if (
    baseUnits === null ||
    baseUnits === undefined ||
    decimals === null ||
    decimals === undefined ||
    !/^\d+$/.test(baseUnits)
  ) {
    return null;
  }
  return formatUnits(BigInt(baseUnits), decimals) as DecimalString;
}

/** An execution, from `direct_executions/query`: a deposit, or a withdrawal's onward leg. */
export function mapExecution(
  raw: UnifoldExecution,
  direction: BridgeDirection = 'deposit',
): BridgeTransfer {
  const delivered = raw.destination_transaction_hashes ?? [];
  return {
    transferId: raw.id,
    direction,
    status: mapExecutionStatus(raw.status),
    amountUsd: (raw.source_amount_usd ?? null) as DecimalString | null,
    receivedAmount: decimalOf(
      raw.destination_amount_base_unit,
      raw.destination_token_metadata?.decimals,
    ),
    source: {
      chain: null,
      chainId: raw.source_chain_id,
      tokenAddress: raw.source_token_address,
      address: null,
      transactionHash: raw.transaction_hash,
    },
    destination: {
      chain: null,
      chainId: raw.destination_chain_id,
      tokenAddress: raw.destination_token_address,
      address: raw.recipient_address,
      transactionHash: delivered[delivered.length - 1] ?? null,
    },
    failureReason: raw.failure_reason,
    createdAt: raw.created_at ?? null,
    updatedAt: raw.updated_at ?? null,
  };
}

/** A withdrawal, from `transfers/withdrawals`. Its id is the XO transaction that funded it. */
export function mapWithdrawal(raw: UnifoldWithdrawal): BridgeTransfer {
  const { source, destination } = raw;
  const to: BridgeLeg =
    destination.type === 'crypto'
      ? {
          chain: destination.chain_name,
          chainId: destination.chain_id,
          tokenAddress: destination.token_address,
          address: destination.to_address ?? null,
          transactionHash:
            raw.receipt.transaction_hash ?? destination.transaction_hash,
        }
      : {
          chain: null,
          chainId: null,
          tokenAddress: null,
          address: null,
          transactionHash: null,
        };
  return {
    transferId: source.transaction_hash ?? raw.id,
    direction: 'withdraw',
    status: mapExecutionStatus(raw.status),
    amountUsd: raw.amount_usd as DecimalString | null,
    receivedAmount:
      destination.type === 'crypto'
        ? decimalOf(raw.receipt.final_amount, destination.token_decimals)
        : null,
    source: {
      chain: source.chain_name,
      chainId: source.chain_id,
      tokenAddress: source.token_address,
      address: null,
      transactionHash: source.transaction_hash,
    },
    destination: to,
    failureReason: raw.failure_reason,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}
