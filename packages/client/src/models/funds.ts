import type { DecimalString } from '../core/types';
import type { BridgeActivity } from '../data/accountSchemas';

/**
 * A family of chains that share an address format: `evm` (Ethereum, Base, Arbitrum and the
 * other EVM chains), `solana`, `bitcoin`, and others the bridge may add.
 */
export type ChainFamily = 'evm' | 'solana' | 'bitcoin' | (string & {});

/** Which way money moves: into the trading wallet (`deposit`) or out of it (`withdraw`). */
export type BridgeDirection = 'deposit' | 'withdraw';

/**
 * A token on one chain that a deposit can be sent in, or a withdrawal can deliver. Pass it, or
 * its `assetId`, to {@link SecureClient.withdraw}.
 */
export type BridgeAsset = {
  /** The SDK's id for this token on this chain: `<chainFamily>:<chainId>:<tokenAddress>`. */
  assetId: string;
  /** The token's symbol, such as `USDC`. */
  symbol: string;
  /** The token's name, such as `USD Coin`. */
  name: string;
  /** The chain's short name, such as `base` or `solana`. */
  chain: string;
  /** The chain's id: a number for EVM chains (`8453`), a name for others (`mainnet`). */
  chainId: string;
  chainFamily: ChainFamily;
  /** The token's address on that chain. EVM addresses are in lower case. */
  tokenAddress: string;
  decimals: number;
  /** The smallest deposit, in dollars, for a deposit asset. `null` for a withdraw asset. */
  minimumUsd: DecimalString | null;
  /** Roughly how long a deposit takes to land, in seconds. `null` when not known. */
  estimatedSeconds: number | null;
};

/**
 * An address that turns what is sent to it into USDC in your trading wallet. One per chain
 * family, and it stays the same: send to it as often as you like.
 */
export type DepositAddress = {
  /** The chains this address takes funds on: every chain of the family. */
  chainFamily: ChainFamily;
  address: string;
};

/**
 * Where a transfer is:
 *
 * - `PENDING`: seen, not delivered yet.
 * - `DELAYED`: slower than usual, still on its way. Not a failure.
 * - `COMPLETE`: delivered. Final.
 * - `FAILED`: will not be delivered. Final. See `failureReason`.
 * - `REFUNDED`: sent back. Final. Read your balances before you send again.
 */
export type BridgeTransferStatus =
  | 'PENDING'
  | 'DELAYED'
  | 'COMPLETE'
  | 'FAILED'
  | 'REFUNDED';

/** One end of a transfer. */
export type BridgeLeg = {
  /** The chain's display name, such as `Base`, when the bridge gave it. */
  chain: string | null;
  /** `null` when this end is not a chain. */
  chainId: string | null;
  tokenAddress: string | null;
  /** Who received the funds, on the destination. `null` when not known. */
  address: string | null;
  /** The transaction on this chain, once there is one. */
  transactionHash: string | null;
};

/** A deposit or a withdrawal, as the bridge reports it. */
export type BridgeTransfer = {
  /**
   * The id to follow it with. For a withdrawal: the transaction hash of the USDC that left your
   * trading wallet. For a deposit: the bridge's id.
   */
  transferId: string;
  direction: BridgeDirection;
  status: BridgeTransferStatus;
  /** What was sent, in dollars. `null` when not known yet. */
  amountUsd: DecimalString | null;
  /** What arrived, in the destination token. `null` until known. */
  receivedAmount: DecimalString | null;
  source: BridgeLeg;
  destination: BridgeLeg;
  /** Why it failed, for `FAILED`. */
  failureReason: string | null;
  /** ISO 8601 times. `null` when the bridge has no record of it yet. */
  createdAt: string | null;
  updatedAt: string | null;
};

/** A finished deposit or withdrawal, from XO's own records. */
export type BridgeHistoryItem = {
  direction: BridgeDirection;
  /** As XO records it, such as `SUCCESS` or `FAILED`. */
  status: string;
  amountUsd: DecimalString;
  transactionHash: string | null;
  /** When it finished, as an ISO 8601 time. */
  completedAt: string;
  /** Conviction points earned, for a deposit. `null` when none. */
  cpEarned: DecimalString | null;
};

/**
 * Maps a finished bridge activity to the {@link BridgeHistoryItem} model. Internal: not
 * exported from the package.
 */
export function toBridgeHistoryItem(raw: BridgeActivity): BridgeHistoryItem {
  return {
    direction: raw.activityType === 'withdrawal' ? 'withdraw' : 'deposit',
    status: raw.status,
    amountUsd: raw.amountUsd as DecimalString,
    transactionHash: raw.onchainTransactionHash ?? raw.transactionHash,
    completedAt: raw.date,
    cpEarned: (raw.cpEarned ?? null) as DecimalString | null,
  };
}
