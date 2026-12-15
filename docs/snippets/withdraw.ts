// Code that docs/withdraw.md quotes: type-checked, never run.

import {
  type SecureClient,
  TransactionFailedError,
  WithdrawError,
} from '@xomarket/client';

export async function withdrawSteps(client: SecureClient, recipient: string) {
  // #region withdraw-asset
  const { items } = await client.listWithdrawAssets().firstPage();
  const usdc = items.find((a) => a.symbol === 'USDC' && a.chain === 'base');
  if (usdc === undefined) {
    throw new Error('USDC on Base is not listed');
  }
  // #endregion withdraw-asset

  // #region withdraw-send
  const { transfer, transaction } = await client.withdraw({
    asset: usdc, // or its assetId
    amount: '25', // USDC out of XO
    recipient,
  });
  console.log(`${transfer.transferId}: sent in ${transaction.transactionHash}`);
  // #endregion withdraw-send

  // #region withdraw-wait
  const done = await client.waitForBridgeTransfer({
    transferId: transfer.transferId,
  });
  console.log(`${done.transferId}: ${done.status}`);
  // #endregion withdraw-wait

  return done;
}

export async function withdrawErrors(
  client: SecureClient,
  assetId: string,
  recipient: string,
) {
  // #region withdraw-errors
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
  // #endregion withdraw-errors
}
