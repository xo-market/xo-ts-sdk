import { describe, expect, test } from 'vitest';
import {
  depositAssetsOf,
  mapChainType,
  mapExecution,
  mapExecutionStatus,
  mapWithdrawal,
  parseAssetId,
  toAssetId,
  withdrawAssetsOf,
} from '../../src/bridge/map';
import {
  ExecutionsSchema,
  SupportedDepositTokensSchema,
  SupportedDestinationTokensSchema,
  WithdrawalsSchema,
} from '../../src/bridge/wire';
import {
  depositTokensFixture,
  destinationTokensFixture,
  executionFixture,
  withdrawalFixture,
} from '../helpers/bridgeFixtures';

const TX = `0x${'ab'.repeat(32)}`;

describe('statuses', () => {
  test.each([
    ['pending', 'PENDING'],
    ['waiting', 'PENDING'],
    ['delayed', 'DELAYED'],
    ['succeeded', 'COMPLETE'],
    ['failed', 'FAILED'],
    ['refunded', 'REFUNDED'],
  ])('%s maps to %s', (raw, mapped) => {
    expect(mapExecutionStatus(raw)).toBe(mapped);
  });

  test('an unknown status reads PENDING in lenient mode', () => {
    expect(mapExecutionStatus('foo')).toBe('PENDING');
  });

  test('an unknown status is rejected by the strict schema', () => {
    expect(() =>
      ExecutionsSchema.strict.parse({
        data: [executionFixture({ status: 'foo' })],
        total_count: 1,
        has_more: false,
      }),
    ).toThrow();
  });
});

describe('chain families and asset ids', () => {
  test('ethereum maps to evm, others stay as they are', () => {
    expect(mapChainType('ethereum')).toBe('evm');
    expect(mapChainType('solana')).toBe('solana');
    expect(mapChainType('xrpl')).toBe('xrpl');
  });

  test('an asset id round-trips, with an evm address lowercased', () => {
    const id = toAssetId(
      'evm',
      '8453',
      '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    );
    expect(id).toBe('evm:8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913');
    expect(parseAssetId(id)).toEqual({
      chainFamily: 'evm',
      chainId: '8453',
      tokenAddress: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
    });
  });

  test('a solana asset id keeps its case', () => {
    const id = toAssetId(
      'solana',
      'mainnet',
      'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    );
    expect(parseAssetId(id)?.tokenAddress).toBe(
      'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    );
  });

  test('a malformed asset id parses to undefined', () => {
    expect(parseAssetId('nope')).toBeUndefined();
    expect(parseAssetId('evm::0x')).toBeUndefined();
  });
});

describe('assets', () => {
  test('deposit assets: one per token and chain, minimum as a string, XO itself left out', () => {
    const raw = SupportedDepositTokensSchema.strict.parse(
      depositTokensFixture(),
    );
    const assets = depositAssetsOf(raw, 3223);
    const base = assets.find((a) => a.chain === 'base' && a.symbol === 'USDC');
    expect(base).toEqual({
      assetId: 'evm:8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
      symbol: 'USDC',
      name: 'USD Coin',
      chain: 'base',
      chainId: '8453',
      chainFamily: 'evm',
      tokenAddress: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
      decimals: 6,
      minimumUsd: '1',
      estimatedSeconds: 30,
    });
    expect(assets.some((a) => a.chainId === '3223')).toBe(false);
    expect(assets.some((a) => a.chainFamily === 'solana')).toBe(true);
  });

  test('withdraw assets carry no minimum', () => {
    const raw = SupportedDestinationTokensSchema.strict.parse(
      destinationTokensFixture(),
    );
    const assets = withdrawAssetsOf(raw);
    expect(assets.find((a) => a.chain === 'base')?.minimumUsd).toBeNull();
    expect(assets.find((a) => a.chain === 'base')?.estimatedSeconds).toBeNull();
  });
});

describe('transfers', () => {
  test('a withdrawal row maps with the XO tx hash as its id and amounts as decimals', () => {
    const [row] = WithdrawalsSchema.strict.parse({
      data: [withdrawalFixture({ sourceTx: TX, status: 'succeeded' })],
      user_id: 'user_1',
    }).data;
    if (row === undefined) throw new Error('no row');
    expect(mapWithdrawal(row)).toMatchObject({
      transferId: TX,
      direction: 'withdraw',
      status: 'COMPLETE',
      amountUsd: '25.00',
      receivedAmount: '24.775',
      source: { chainId: '3223', transactionHash: TX },
      destination: { chainId: '8453', address: `0x${'44'.repeat(20)}` },
      failureReason: null,
    });
  });

  test('a deposit execution maps with its own id and base units turned into decimals', () => {
    const [row] = ExecutionsSchema.strict.parse({
      data: [executionFixture({ status: 'waiting' })],
      total_count: 1,
      has_more: false,
    }).data;
    if (row === undefined) throw new Error('no row');
    expect(mapExecution(row)).toMatchObject({
      transferId: 'exec_1',
      direction: 'deposit',
      status: 'PENDING',
      amountUsd: '10.00',
      receivedAmount: '9.95',
      source: { chainId: '8453', transactionHash: TX },
      destination: { chainId: '3223', transactionHash: null },
    });
  });

  test('a deposit whose decimals are not given has no received amount', () => {
    const [row] = ExecutionsSchema.lenient.parse({
      data: [executionFixture({ destinationDecimals: null })],
      total_count: 1,
      has_more: false,
    }).data;
    if (row === undefined) throw new Error('no row');
    expect(mapExecution(row).receivedAmount).toBeNull();
  });
});

describe('the token lists as the live bridge sends them', () => {
  // Mainnet, 2026-12-15: 19 tokens on the withdraw list (WETH, cbBTC…) are not stablecoins and
  // carry `stablecoin_fiat_currency: null`; a token may leave out its icons or the flag too.
  const loosened = (raw: Record<string, unknown>) => {
    const { data } = raw as { data: Array<Record<string, unknown>> };
    return {
      data: data.map((token, i) =>
        i === 0
          ? {
              ...token,
              is_stablecoin: false,
              stablecoin_fiat_currency: null,
              icon_url: null,
              icon_urls: null,
            }
          : token,
      ),
    };
  };

  test.each([true, false])(
    'a token with null stablecoin fields and icons parses (strict: %s)',
    (strict) => {
      const schema = strict ? 'strict' : 'lenient';
      expect(
        SupportedDestinationTokensSchema[schema].safeParse(
          loosened(destinationTokensFixture()),
        ).success,
      ).toBe(true);
      expect(
        SupportedDepositTokensSchema[schema].safeParse(
          loosened(depositTokensFixture()),
        ).success,
      ).toBe(true);
    },
  );
});
