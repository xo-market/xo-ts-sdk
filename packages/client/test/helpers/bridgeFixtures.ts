// The bridge's answers, as the backend's /api/bridge routes pass them through (shapes checked
// live, 2026-12-15), cut down to what the tests need.

const USDC_BASE = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const USDC_E_XO = '0x80c12230ce677e6f304027a14780edd2a829ab0c';
const ICON = 'https://bridge.xo.test/icon.svg';
const ICONS = [{ url: ICON, format: 'svg' }];

function depositChain(
  network: string,
  chainId: string,
  chainType: string,
  token: string,
  min: number,
  seconds: number | null,
): Record<string, unknown> {
  return {
    chain_id: chainId,
    chain_name: network[0]?.toUpperCase() + network.slice(1),
    network,
    chain_type: chainType,
    token_address: token,
    estimated_price_impact_percent: 0,
    max_slippage_percent: 0.25,
    estimated_processing_time: seconds,
    minimum_deposit_amount_usd: min,
    decimals: 6,
    icon_url: ICON,
    icon_urls: ICONS,
  };
}

/** `GET /v1/public/tokens/supported_deposit_tokens`, for USDC.e on XO. */
export function depositTokensFixture(): Record<string, unknown> {
  return {
    data: [
      {
        symbol: 'USDC',
        currency: 'usdc',
        name: 'USD Coin',
        icon_url: ICON,
        icon_urls: ICONS,
        is_newly_added: false,
        is_stablecoin: true,
        stablecoin_fiat_currency: 'usd',
        chains: [
          depositChain('base', '8453', 'ethereum', USDC_BASE, 1, 30),
          depositChain(
            'solana',
            'mainnet',
            'solana',
            'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
            3,
            60,
          ),
        ],
      },
      {
        symbol: 'USDC.e',
        currency: 'usdc_e',
        name: 'Bridged USDC',
        icon_url: ICON,
        icon_urls: ICONS,
        is_newly_added: false,
        is_stablecoin: true,
        stablecoin_fiat_currency: 'usd',
        chains: [depositChain('xo', '3223', 'ethereum', USDC_E_XO, 1, 10)],
      },
    ],
  };
}

/** `GET /v1/public/tokens/supported_destination_tokens` for a withdrawal from an EVM chain. */
export function destinationTokensFixture(): Record<string, unknown> {
  const chain = (
    network: string,
    chainId: string,
    chainType: string,
    token: string,
  ) => ({
    chain_id: chainId,
    chain_name: network,
    network,
    chain_type: chainType,
    token_address: token,
    decimals: 6,
    icon_url: ICON,
    icon_urls: ICONS,
  });
  return {
    data: [
      {
        symbol: 'USDC',
        currency: 'usdc',
        name: 'USD Coin',
        icon_url: ICON,
        icon_urls: ICONS,
        is_stablecoin: true,
        stablecoin_fiat_currency: 'usd',
        chains: [
          chain('base', '8453', 'ethereum', USDC_BASE),
          chain(
            'solana',
            'mainnet',
            'solana',
            'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
          ),
        ],
      },
    ],
  };
}

const TX = `0x${'ab'.repeat(32)}`;

/** One row of `POST /v1/public/direct_executions/query`: a deposit of 10 USDC from Base. */
export function executionFixture(
  o: { status?: string; destinationDecimals?: number | null } = {},
): Record<string, unknown> {
  return {
    id: 'exec_1',
    project_id: 'proj_1',
    user_id: 'user_1',
    deposit_wallet_id: 'wallet_1',
    transaction_hash: TX,
    recipient_address: `0x${'22'.repeat(20)}`,
    source_chain_type: 'ethereum',
    source_chain_id: '8453',
    source_token_address: USDC_BASE,
    destination_chain_type: 'ethereum',
    destination_chain_id: '3223',
    destination_token_address: USDC_E_XO,
    source_amount_base_unit: '10000000',
    source_amount_usd: '10.00',
    destination_amount_base_unit: '9950000',
    destination_amount_usd: '9.95',
    created_at: '2026-12-15T10:00:00.000Z',
    updated_at: '2026-12-15T10:01:00.000Z',
    explorer_url: 'https://basescan.org/tx/x',
    destination_explorer_url: null,
    destination_transaction_hashes: [],
    status: o.status ?? 'pending',
    failure_reason: null,
    source_token_metadata: { icon_url: ICON, decimals: 6 },
    destination_token_metadata:
      o.destinationDecimals === null
        ? { icon_url: ICON }
        : { icon_url: ICON, decimals: o.destinationDecimals ?? 6 },
  };
}

/** One row of `POST /v1/public/transfers/withdrawals`: 25 USDC.e from XO to USDC on Base. */
export function withdrawalFixture(
  o: { sourceTx?: string; status?: string; failureReason?: string | null } = {},
): Record<string, unknown> {
  return {
    id: 'wd_1',
    status: o.status ?? 'pending',
    created_at: '2026-12-15T10:00:00.000Z',
    updated_at: '2026-12-15T10:01:00.000Z',
    amount: '25000000',
    amount_usd: '25.00',
    receipt: {
      final_amount: '24775000',
      final_amount_usd: '24.78',
      transaction_hash: null,
      explorer_url: null,
    },
    fees: { platform_fee: '0.22' },
    source: {
      type: 'crypto',
      currency: 'usdc_e',
      chain_type: 'ethereum',
      chain_id: '3223',
      chain_name: 'XO',
      token_address: USDC_E_XO,
      transaction_hash: o.sourceTx ?? TX,
      explorer_url: null,
      token_icon_url: null,
      token_decimals: 6,
    },
    destination: {
      type: 'crypto',
      currency: 'usdc',
      chain_type: 'ethereum',
      chain_id: '8453',
      chain_name: 'Base',
      token_address: USDC_BASE,
      to_address: `0x${'44'.repeat(20)}`,
      transaction_hash: null,
      explorer_url: null,
      token_icon_url: null,
      token_decimals: 6,
    },
    failure_reason: o.failureReason ?? null,
  };
}
