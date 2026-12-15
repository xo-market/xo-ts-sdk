import { createSecureClient } from '@xomarket/client';
import { privateKey } from '@xomarket/client/viem';
import { never } from './lib/assert';
import { requireEnv } from './lib/env';

// Where to send a deposit, and the newest deposits. It sends nothing: send the funds from any
// wallet of yours on Base.

const client = await createSecureClient({
  signer: privateKey(requireEnv('XO_PK')),
});

const { items } = await client.listDepositAssets().firstPage();
const usdc =
  items.find((asset) => asset.symbol === 'USDC' && asset.chain === 'base') ??
  never('USDC on Base is not on the deposit list');

const addresses = await client.fetchDepositAddresses();
const address =
  addresses.find((a) => a.chainFamily === usdc.chainFamily) ??
  never(`No ${usdc.chainFamily} deposit address`);
console.log(
  `Send at least $${usdc.minimumUsd ?? '0'} of ${usdc.symbol} on ${usdc.chain} to ${address.address}. It lands as USDC in your trading wallet; the address is yours and does not change.`,
);

const { items: deposits } = await client
  .listBridgeTransfers({ direction: 'deposit' })
  .firstPage();
if (deposits.length === 0) {
  console.log('No deposits yet.');
}
for (const deposit of deposits.slice(0, 5)) {
  console.log(
    deposit.amountUsd === null
      ? `${deposit.transferId}: ${deposit.status}`
      : `${deposit.transferId}: ${deposit.status}, ${deposit.amountUsd} USD`,
  );
}
