import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// examples/scripts/src/deposit.ts: where to send a deposit. It prints the trading wallet's EVM
// deposit address with the minimum of USDC on Base, then the newest deposits and their status.
// It sends nothing. The client is a fake: nothing here reaches a host.

// A path in a variable, so that this package's type check (NodeNext) leaves the example to its
// own (`pnpm --filter @xomarket/examples typecheck`, which resolves imports as bundlers do).
const EXAMPLE = fileURLToPath(
  new URL('../../examples/scripts/src/deposit.ts', import.meta.url),
);

const fake = vi.hoisted(() => ({ client: undefined as unknown }));

vi.mock('@xomarket/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@xomarket/client')>();
  return { ...actual, createSecureClient: vi.fn(async () => fake.client) };
});

const DEPOSIT_ADDRESS = '0x00000000000000000000000000000000000000d1';
const USDC_ON_BASE = {
  assetId: 'evm:8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
  symbol: 'USDC',
  chain: 'base',
  chainFamily: 'evm',
  minimumUsd: '3',
};

function client(o: { assets?: unknown[]; transfers?: unknown[] } = {}) {
  return {
    listDepositAssets: vi.fn(() => ({
      firstPage: async () => ({
        items: o.assets ?? [USDC_ON_BASE],
        hasMore: false,
      }),
    })),
    fetchDepositAddresses: vi.fn(async () => [
      { chainFamily: 'solana', address: 'So1ana' },
      { chainFamily: 'evm', address: DEPOSIT_ADDRESS },
    ]),
    listBridgeTransfers: vi.fn(() => ({
      firstPage: async () => ({ items: o.transfers ?? [], hasMore: false }),
    })),
  };
}

/** Runs the script (a top-level-await module) once, with its output captured. */
async function run(): Promise<{ lines: string[]; error: unknown }> {
  const lines: string[] = [];
  const log = vi
    .spyOn(console, 'log')
    .mockImplementation((line: unknown) => void lines.push(String(line)));
  try {
    await import(EXAMPLE);
    return { lines, error: undefined };
  } catch (error) {
    return { lines, error };
  } finally {
    log.mockRestore();
  }
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('XO_PK', `0x${'11'.repeat(32)}`);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('examples/scripts/src/deposit.ts', () => {
  test('prints the EVM deposit address with the minimum of USDC on Base', async () => {
    const c = client();
    fake.client = c;
    const { lines, error } = await run();
    expect(error).toBeUndefined();
    expect(c.fetchDepositAddresses).toHaveBeenCalledTimes(1);
    expect(lines).toContain(
      `Send at least $3 of USDC on base to ${DEPOSIT_ADDRESS}. It lands as USDC in your trading wallet; the address is yours and does not change.`,
    );
  });

  test('lists the newest deposits with their status', async () => {
    fake.client = client({
      transfers: [
        { transferId: 'dep_2', status: 'PENDING', amountUsd: null },
        { transferId: 'dep_1', status: 'COMPLETE', amountUsd: '25' },
      ],
    });
    const { lines } = await run();
    expect(lines).toContain('dep_2: PENDING');
    expect(lines).toContain('dep_1: COMPLETE, 25 USD');
  });

  test('says when there are no deposits yet', async () => {
    fake.client = client();
    const { lines } = await run();
    expect(lines).toContain('No deposits yet.');
  });

  test('stops when USDC on Base is not listed', async () => {
    fake.client = client({ assets: [] });
    const { error } = await run();
    expect(String(error)).toContain('USDC on Base is not on the deposit list');
  });
});
