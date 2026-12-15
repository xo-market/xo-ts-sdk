import type { Address } from 'viem';
import { expect, test } from 'vitest';
import { FundsClient } from '../src/bridge/funds';
import type { BridgeAsset } from '../src/index';
import {
  describeLive,
  describeSignedIn,
  env,
  live,
  liveTransport,
  trackClients,
} from './setup';

// The deposit and withdrawal reads against the real bridge (Unifold) and XO's backend, with
// strict responses, so a field the bridge adds, drops or types differently fails the read.
//
// - Without a wallet: the asset lists, which need only XO's publishable key.
// - With the e2e wallet: its deposit addresses (the same ones every time), its transfers and
//   XO's history of them. The wallet holds nothing and never moves funds.
//
// Nothing is sent: the read-only guard refuses the request that creates a withdrawal's address
// (e2e/setup.ts), and no test calls `withdraw`.

const BASE_CHAIN_ID = '8453';
const BASE_USDC = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';

const isBaseUsdc = (asset: BridgeAsset): boolean =>
  asset.chainId === BASE_CHAIN_ID &&
  asset.tokenAddress?.toLowerCase() === BASE_USDC;

function expectAsset(asset: BridgeAsset): void {
  expect(asset.assetId.split(':')).toHaveLength(3);
  expect(asset.symbol.length).toBeGreaterThan(0);
  expect(asset.decimals === null || Number.isInteger(asset.decimals)).toBe(
    true,
  );
}

describeLive('Live bridge assets on mainnet (strict, no wallet)', () => {
  // The asset lists read no account: a client of the funds engine with no trading wallet.
  const funds = new FundsClient({
    env,
    transport: liveTransport(),
    strict: true,
    trader: async () => {
      throw new Error('no wallet in this block');
    },
    externalUserId: async () => {
      throw new Error('no wallet in this block');
    },
    usdcBalance: async () => 0n,
    sendUsdc: async () => {
      throw new Error('nothing is sent');
    },
    readSend: async () => undefined,
    blockOf: async () => undefined,
    sendsTo: async () => [],
  });

  test('the deposit assets include USDC on Base, each with its minimum, and never XO itself', async () => {
    const assets = await live('listDepositAssets', () =>
      funds.listDepositAssets(),
    );
    expect(assets.length).toBeGreaterThan(0);
    for (const asset of assets) expectAsset(asset);
    const usdc = assets.find(isBaseUsdc);
    expect(usdc, 'USDC on Base').toBeDefined();
    expect(usdc?.chainFamily).toBe('evm');
    expect(Number(usdc?.minimumUsd)).toBeGreaterThan(0);
    expect(assets.some((a) => a.chainId === String(env.chainId))).toBe(false);
  });

  test('the withdraw assets include USDC on Base', async () => {
    const assets = await live('listWithdrawAssets', () =>
      funds.listWithdrawAssets(),
    );
    expect(assets.length).toBeGreaterThan(0);
    for (const asset of assets) expectAsset(asset);
    expect(assets.some(isBaseUsdc), 'USDC on Base').toBe(true);
  });
});

describeSignedIn(
  'Live deposit addresses and transfers on mainnet: the e2e wallet (strict)',
  () => {
    const clients = trackClients();

    test('the deposit addresses, the transfers and the history parse', async () => {
      const { client } = await clients.create();

      const addresses = await live('fetchDepositAddresses', () =>
        client.fetchDepositAddresses(),
      );
      const evm = addresses.find((a) => a.chainFamily === 'evm');
      expect(evm?.address).toMatch(/^0x[0-9a-fA-F]{40}$/);
      // Never the trading wallet itself: a deposit there would skip the bridge.
      expect(evm?.address.toLowerCase()).not.toBe(
        (client.wallet as Address).toLowerCase(),
      );
      // The same addresses on a second read.
      expect(await client.fetchDepositAddresses()).toEqual(addresses);

      const transfers = await live('listBridgeTransfers', () =>
        client.listBridgeTransfers().firstPage(),
      );
      expect(transfers.hasMore).toBe(false);

      const history = await live('listBridgeHistory', () =>
        client.listBridgeHistory().firstPage(),
      );
      expect(Array.isArray(history.items)).toBe(true);
    });
  },
);
