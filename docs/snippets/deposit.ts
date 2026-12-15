// Code that docs/deposit.md quotes: type-checked, never run.

import type { SecureClient } from '@xomarket/client';

export async function depositSteps(client: SecureClient) {
  // #region deposit-asset
  const { items } = await client.listDepositAssets().firstPage();
  const usdc = items.find((a) => a.symbol === 'USDC' && a.chain === 'base');
  if (usdc === undefined) {
    throw new Error('USDC on Base is not listed');
  }
  console.log(`Send at least $${usdc.minimumUsd ?? '0'} of ${usdc.symbol}`);
  // #endregion deposit-asset

  // #region deposit-address
  const addresses = await client.fetchDepositAddresses();
  const address = addresses.find((a) => a.chainFamily === usdc.chainFamily);
  if (address === undefined) {
    throw new Error(`No ${usdc.chainFamily} deposit address`);
  }
  console.log(`Send ${usdc.symbol} on ${usdc.chain} to ${address.address}`);
  // #endregion deposit-address

  return address;
}

export async function trackDeposits(client: SecureClient) {
  // #region deposit-track
  const { items } = await client
    .listBridgeTransfers({ direction: 'deposit' })
    .firstPage();
  const [latest] = items;
  if (latest !== undefined) {
    const done = await client.waitForBridgeTransfer({
      transferId: latest.transferId,
    }); // up to an hour
    console.log(`${done.transferId}: ${done.status}, ${done.amountUsd} USD`);
  }
  // #endregion deposit-track
}

export async function bridgeHistory(client: SecureClient) {
  // #region bridge-history
  for await (const page of client.listBridgeHistory({
    dateFrom: '2026-12-01',
  })) {
    for (const item of page.items) {
      console.log(item.completedAt, item.direction, item.amountUsd);
    }
  }
  // #endregion bridge-history
}
