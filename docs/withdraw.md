# Withdraw

USDC leaves your trading wallet, and the bridge delivers the token you pick to any address.

> [!WARNING]
> A wrong recipient can't be undone, and a withdrawal sends once. After an error with
> `mayHaveLanded: true`, check the transfer before you send anything.

## 1. Pick a token

<!-- snippet: docs/snippets/withdraw.ts#withdraw-asset -->
```ts
const { items } = await client.listWithdrawAssets().firstPage();
const usdc = items.find((a) => a.symbol === 'USDC' && a.chain === 'base');
if (usdc === undefined) {
  throw new Error('USDC on Base is not listed');
}
```

## 2. Withdraw

<!-- snippet: docs/snippets/withdraw.ts#withdraw-send -->
```ts
const { transfer, transaction } = await client.withdraw({
  asset: usdc, // or its assetId
  amount: '25', // USDC out of XO
  recipient,
});
console.log(`${transfer.transferId}: sent in ${transaction.transactionHash}`);
```

`amount` is the USDC that leaves XO. XO pays the gas by default. Before anything is sent,
`withdraw` checks:

- the amount: a number above 0 with at most 6 decimals (`invalid_input`);
- the asset: one `listWithdrawAssets` lists (`invalid_input`);
- the recipient: a valid address on the asset's chain, never a `0x` address for a non-EVM
  chain (`invalid_input`);
- your balance: you hold the amount (`insufficient_balance`);
- the bridge's minimum: `amount_out_of_range`, whose message names it;
- the bridge takes withdrawals from XO right now (`bridge_not_available`).

It then sends your USDC once, to an address the bridge made for this withdrawal. The recipient
check only proves the address is valid. Check that it's the right one yourself.

## 3. Wait for it

<!-- snippet: docs/snippets/withdraw.ts#withdraw-wait -->
```ts
const done = await client.waitForBridgeTransfer({
  transferId: transfer.transferId,
});
console.log(`${done.transferId}: ${done.status}`);
```

Only `COMPLETE` means it was delivered.

## Transfer status

Read a transfer with `fetchBridgeTransfer({ transferId })`, or list yours, newest first, with
`listBridgeTransfers()`. A withdrawal's `transferId` is the hash of its USDC transfer on XO.

| Status | Meaning |
| --- | --- |
| `PENDING` | Not delivered yet, or not seen by the bridge yet. |
| `DELAYED` | Taking longer than usual. It may still complete. |
| `COMPLETE` | Delivered. Final. |
| `FAILED` | Not delivered. Final. For a withdrawal whose USDC transfer reverted, nothing left your wallet. |
| `REFUNDED` | Not delivered, and the funds were returned. Final. |

## Errors

<!-- snippet: docs/snippets/withdraw.ts#withdraw-errors -->
```ts
try {
  await client.withdraw({ asset: assetId, amount: '25', recipient });
} catch (error) {
  if (!WithdrawError.isError(error)) throw error;
  if (error.code === 'mfa_not_supported') {
    console.log(
      'This account uses two-factor withdrawals: use the XO website',
    );
  } else if (error.mayHaveLanded === true) {
    const hash =
      error instanceof TransactionFailedError ? error.transactionHash : '';
    console.log(`Look up the transfer ${hash} before you send again`);
  } else {
    console.log(`Nothing was sent: ${error.code}`);
  }
}
```

Accounts that turned on two-factor authentication for withdrawals can't withdraw through the
SDK yet. They get `mfa_not_supported`, and nothing is sent. Withdraw from the XO website instead.

## When the outcome is unknown

If `withdraw` throws with `mayHaveLanded: true`, the USDC may have left your wallet. Look the
transfer up by the error's `transactionHash`, or its `nonce` when there is no hash, as in
[Positions](positions.md#when-the-outcome-is-unknown). Then read it with
`fetchBridgeTransfer({ transferId: transactionHash })`. Send nothing until you know.

## Next steps

- [Deposit](deposit.md)
- [Read your balances](positions.md#read-your-balances)
