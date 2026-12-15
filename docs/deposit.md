# Deposit

Send a listed token to your deposit address, and it lands as USDC in your trading wallet.

> [!WARNING]
> Send only a listed token, on its own chain, to the address of that chain's family. Send at
> least the token's `minimumUsd`: a smaller deposit may not arrive.

## 1. Pick a token

<!-- snippet: docs/snippets/deposit.ts#deposit-asset -->
```ts
const { items } = await client.listDepositAssets().firstPage();
const usdc = items.find((a) => a.symbol === 'USDC' && a.chain === 'base');
if (usdc === undefined) {
  throw new Error('USDC on Base is not listed');
}
console.log(`Send at least $${usdc.minimumUsd ?? '0'} of ${usdc.symbol}`);
```

Each asset has its chain, its token address and its `minimumUsd`.

## 2. Get your deposit address

<!-- snippet: docs/snippets/deposit.ts#deposit-address -->
```ts
const addresses = await client.fetchDepositAddresses();
const address = addresses.find((a) => a.chainFamily === usdc.chainFamily);
if (address === undefined) {
  throw new Error(`No ${usdc.chainFamily} deposit address`);
}
console.log(`Send ${usdc.symbol} on ${usdc.chain} to ${address.address}`);
```

You have one address per chain family (`evm`, `solana`, `bitcoin`, and so on). Your addresses
don't change, so you can send to them again and again. One EVM address takes every EVM chain
listed.

## 3. Send the funds

The SDK does not send deposits. From any wallet, send the token on its chain to the address.
The bridge swaps it to USDC and delivers it to your trading wallet, usually within minutes.

## 4. Track it

<!-- snippet: docs/snippets/deposit.ts#deposit-track -->
```ts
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
```

Only `COMPLETE` means the USDC arrived. A timed-out wait does not stop the deposit. The
statuses are listed under [Transfer status](withdraw.md#transfer-status).

## History

<!-- snippet: docs/snippets/deposit.ts#bridge-history -->
```ts
for await (const page of client.listBridgeHistory({
  dateFrom: '2026-12-01',
})) {
  for (const item of page.items) {
    console.log(item.completedAt, item.direction, item.amountUsd);
  }
}
```

`listBridgeHistory` reads XO's record of your finished deposits and withdrawals.
`listBridgeTransfers` reads the bridge's live view, including transfers still in progress.

## Next steps

- [Withdraw](withdraw.md)
- [Read your balances](positions.md#read-your-balances)
