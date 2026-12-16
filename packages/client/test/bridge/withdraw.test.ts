import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import {
  RequestRejectedError,
  TransactionFailedError,
  XoError,
} from '../../src/core/errors';
import { fundsRig, INTENT, SENT_TX, TRADER } from '../helpers/fundsRig';
import { testEnv } from '../helpers/testEnv';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const BASE_USDC = 'evm:8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const SOL_USDC = 'solana:mainnet:EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const RECIPIENT = '0x4444444444444444444444444444444444444444';
const SOL_RECIPIENT = 'BrFfNDPcwqLTGoECokFRbK8TRL2Au3Gn3m52Nf7vQgjD';

/** Whether the SDK asked the backend for a withdrawal address. */
function intentCreated(calls: Array<{ path: string; body: unknown }>): boolean {
  return calls.some((c) => c.path === '/api/bridge/withdraw-address');
}

describe('withdraw: happy path', () => {
  test('sends one USDC transfer of the amount to the intent and returns transferId = tx hash', async () => {
    const { funds, sends, calls } = fundsRig(server);
    const { transfer, tx } = await funds.withdraw({
      asset: BASE_USDC,
      amount: '25',
      recipient: RECIPIENT,
    });
    expect(sends).toEqual([{ to: INTENT, amount: '25' }]);
    expect(tx.txHash).toBe(SENT_TX);
    expect(transfer).toMatchObject({
      transferId: SENT_TX,
      direction: 'withdraw',
      status: 'PENDING',
      amountUsd: null,
      destination: { chainId: '8453', address: RECIPIENT },
    });
    const intent = calls.filter(
      (c) => c.path === '/api/bridge/withdraw-address',
    );
    // Once, naming only the far side: the backend sets XO's side and the user.
    expect(intent).toHaveLength(1);
    expect(intent[0]?.body).toEqual({
      chainType: 'ethereum',
      chainId: '8453',
      tokenAddress: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
      recipient: RECIPIENT,
    });
  });

  test('a Solana destination with a Solana recipient goes through, its address kept as written', async () => {
    const { funds, sends, calls } = fundsRig(server);
    await funds.withdraw({
      asset: SOL_USDC,
      amount: '5',
      recipient: SOL_RECIPIENT,
    });
    expect(sends).toHaveLength(1);
    const intent = calls.find((c) => c.path === '/api/bridge/withdraw-address');
    expect(intent?.body).toMatchObject({
      chainType: 'solana',
      recipient: SOL_RECIPIENT,
    });
  });

  test('takes a BridgeAsset object as well as an id', async () => {
    const { funds, sends } = fundsRig(server);
    const assets = await funds.listWithdrawAssets();
    const base = assets.find((a) => a.assetId === BASE_USDC);
    if (base === undefined) throw new Error('no base');
    await funds.withdraw({ asset: base, amount: '2', recipient: RECIPIENT });
    expect(sends).toHaveLength(1);
  });

  test('a reverted transfer returns FAILED with a reason, and nothing left the wallet', async () => {
    const { funds } = fundsRig(server, {
      send: async () => ({
        txHash: SENT_TX,
        status: 'reverted',
        blockNumber: 1n,
      }),
    });
    const { transfer } = await funds.withdraw({
      asset: BASE_USDC,
      amount: '2',
      recipient: RECIPIENT,
    });
    expect(transfer.status).toBe('FAILED');
    expect(transfer.failureReason).toMatch(/reverted/);
  });
});

describe('withdraw: refusals send nothing', () => {
  test('refuses a solana recipient for an evm asset, before any intent', async () => {
    const { funds, sends, calls } = fundsRig(server);
    const error = await funds
      .withdraw({ asset: BASE_USDC, amount: '5', recipient: SOL_RECIPIENT })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({
      code: 'invalid_input',
      mayHaveLanded: false,
    });
    expect(sends).toEqual([]);
    expect(intentCreated(calls)).toBe(false);
  });

  test.each(['1.0000001', '0', '-1', 'abc', ''])(
    'refuses the amount %j',
    async (amount) => {
      const { funds, sends, calls } = fundsRig(server);
      const error = await funds
        .withdraw({ asset: BASE_USDC, amount, recipient: RECIPIENT })
        .catch((e: unknown) => e);
      expect(error).toMatchObject({
        code: 'invalid_input',
        mayHaveLanded: false,
      });
      expect(sends).toEqual([]);
      expect(intentCreated(calls)).toBe(false);
    },
  );

  test('refuses balance + 0.000001 with insufficient_balance', async () => {
    const { funds, sends, calls } = fundsRig(server, { balance: 10_000_000n });
    const error = await funds
      .withdraw({ asset: BASE_USDC, amount: '10.000001', recipient: RECIPIENT })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({
      code: 'insufficient_balance',
      mayHaveLanded: false,
    });
    expect(sends).toEqual([]);
    expect(intentCreated(calls)).toBe(false);
  });

  test('refuses below the minimum with amount_out_of_range, naming it', async () => {
    const { funds, sends } = fundsRig(server, { minimum: 3 });
    const error = await funds
      .withdraw({ asset: BASE_USDC, amount: '2.99', recipient: RECIPIENT })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({
      code: 'amount_out_of_range',
      mayHaveLanded: false,
    });
    expect((error as Error).message).toContain('3');
    expect(sends).toEqual([]);
  });

  test('refuses an unknown asset id', async () => {
    const { funds, sends } = fundsRig(server);
    const error = await funds
      .withdraw({ asset: 'evm:1:0xdead', amount: '5', recipient: RECIPIENT })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ code: 'invalid_input' });
    expect(sends).toEqual([]);
  });

  test('refuses a recipient the bridge cannot deliver to (the backend says recipient_invalid): nothing sent', async () => {
    const { funds, sends } = fundsRig(server, { verify: { valid: false } });
    const error = await funds
      .withdraw({ asset: BASE_USDC, amount: '5', recipient: RECIPIENT })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({
      code: 'invalid_input',
      mayHaveLanded: false,
    });
    expect((error as Error).message).toContain('cannot deliver');
    expect(sends).toEqual([]);
  });

  test('withdraw: backend 502 on withdraw-address is not retried, nothing sent', async () => {
    // A transport that retries reads three times still asks for the address once.
    const { funds, sends } = fundsRig(server, { maxRetries: 3 });
    let asked = 0;
    server.use(
      http.post(`${testEnv.backendUrl}/api/bridge/withdraw-address`, () => {
        asked += 1;
        return HttpResponse.json(
          {
            statusCode: 502,
            error: 'bridge_unavailable',
            message: 'The bridge is unavailable: try again shortly',
          },
          { status: 502 },
        );
      }),
    );
    const error = await funds
      .withdraw({ asset: BASE_USDC, amount: '5', recipient: RECIPIENT })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({
      code: 'bridge_unavailable',
      mayHaveLanded: false,
    });
    expect(sends).toEqual([]);
    expect(asked).toBe(1);
  });

  test.each([
    ['no ethereum wallet', []],
    [
      'two ethereum wallets',
      [
        { id: 'a', chain_type: 'ethereum', address: INTENT },
        {
          id: 'b',
          chain_type: 'ethereum',
          address: '0x6666666666666666666666666666666666666666',
        },
      ],
    ],
  ])('refuses %s for the intent', async (_label, wallets) => {
    const full = (wallets as Array<Record<string, unknown>>).map((w) => ({
      destination_chain_type: 'ethereum',
      destination_chain_id: '8453',
      destination_token_address: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
      recipient_address: RECIPIENT,
      ...w,
    }));
    const { funds, sends } = fundsRig(server, { withdrawWallets: full });
    const error = await funds
      .withdraw({ asset: BASE_USDC, amount: '5', recipient: RECIPIENT })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({
      code: 'unexpected_response',
      mayHaveLanded: false,
    });
    expect(sends).toEqual([]);
  });

  test.each([
    ['USDC.e itself', '0x80c12230ce677e6f304027a14780edd2a829ab0c'],
    ['the trading wallet', TRADER],
    ['not an address', 'nope'],
  ])('refuses an intent that is %s', async (_label, address) => {
    const { funds, sends } = fundsRig(server, {
      withdrawWallets: [
        {
          id: 'w',
          chain_type: 'ethereum',
          address,
          destination_chain_type: 'ethereum',
          destination_chain_id: '8453',
          destination_token_address:
            '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
          recipient_address: RECIPIENT,
        },
      ],
    });
    const error = await funds
      .withdraw({ asset: BASE_USDC, amount: '5', recipient: RECIPIENT })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({
      code: 'unexpected_response',
      mayHaveLanded: false,
    });
    expect(sends).toEqual([]);
  });

  test('refuses an intent that delivers to someone other than the recipient', async () => {
    const { funds, sends } = fundsRig(server, {
      withdrawWallets: [
        {
          id: 'w',
          chain_type: 'ethereum',
          address: INTENT,
          destination_chain_type: 'ethereum',
          destination_chain_id: '8453',
          destination_token_address:
            '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
          recipient_address: '0x7777777777777777777777777777777777777777',
        },
      ],
    });
    await expect(
      funds.withdraw({ asset: BASE_USDC, amount: '5', recipient: RECIPIENT }),
    ).rejects.toMatchObject({
      code: 'unexpected_response',
      mayHaveLanded: false,
    });
    expect(sends).toEqual([]);
  });
});

describe('withdraw: the send', () => {
  test('maps the sponsor mfa_required refusal to mfa_not_supported, nothing sent', async () => {
    const { funds } = fundsRig(server, {
      send: async () => {
        throw Object.assign(
          new RequestRejectedError('mfa code required', {
            code: 'mfa_required',
            service: 'sponsor',
            status: 403,
          }),
          { mayHaveLanded: false },
        );
      },
    });
    const error = await funds
      .withdraw({ asset: BASE_USDC, amount: '5', recipient: RECIPIENT })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(XoError);
    expect(error).toMatchObject({
      code: 'mfa_not_supported',
      mayHaveLanded: false,
    });
    expect((error as Error).message).toMatch(/two-factor/);
  });

  test('a mayHaveLanded error propagates with its transactionHash', async () => {
    const failure = new TransactionFailedError('lost', {
      code: 'send_failed',
      mayHaveLanded: true,
      transactionHash: SENT_TX,
    });
    const { funds } = fundsRig(server, {
      send: async () => {
        throw failure;
      },
    });
    const error = await funds
      .withdraw({ asset: BASE_USDC, amount: '5', recipient: RECIPIENT })
      .catch((e: unknown) => e);
    expect(error).toBe(failure);
  });
});

describe('listWithdrawAssets', () => {
  test("reads the backend's public withdraw-assets list", async () => {
    const { funds, calls } = fundsRig(server);
    const assets = await funds.listWithdrawAssets();
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      'GET /api/bridge/withdraw-assets',
    ]);
    expect(assets.map((a) => a.assetId)).toContain(BASE_USDC);
  });

  test('a bridge outage is a RequestRejectedError', async () => {
    const { funds } = fundsRig(server);
    server.use(
      http.get(`${testEnv.backendUrl}/api/bridge/withdraw-assets`, () =>
        HttpResponse.json(
          { statusCode: 502, error: 'bridge_unavailable' },
          { status: 502 },
        ),
      ),
    );
    await expect(funds.listWithdrawAssets()).rejects.toBeInstanceOf(
      RequestRejectedError,
    );
  });
});
