import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { RequestRejectedError } from '../../src/core/errors';
import { fundsRig } from '../helpers/fundsRig';
import { testEnv } from '../helpers/testEnv';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const BRIDGE = `${testEnv.backendUrl}/api/bridge`;

describe('fetchDepositAddresses', () => {
  test("reads the account's addresses from the backend, signed in, naming no user", async () => {
    const { funds, calls } = fundsRig(server);
    await funds.fetchDepositAddresses();
    const read = calls.find((c) => c.path === '/api/bridge/deposit-addresses');
    expect(read?.method).toBe('GET');
    expect(read?.body).toBeUndefined();
    expect([...(read?.query.keys() ?? [])]).toEqual([]);
  });

  test('maps ethereum, solana and bitcoin wallets to evm, solana and bitcoin', async () => {
    const { funds } = fundsRig(server);
    const addresses = await funds.fetchDepositAddresses();
    expect(addresses.map((a) => a.chainFamily)).toEqual([
      'evm',
      'solana',
      'bitcoin',
    ]);
    expect(addresses[0]?.address).toBe(
      '0xd9d195c4fc1ef4352d3d51476d34f4d20b255217',
    );
  });

  test('a refusal is a RequestRejectedError from the backend, with its code', async () => {
    const { funds } = fundsRig(server);
    server.use(
      http.get(`${BRIDGE}/deposit-addresses`, () =>
        HttpResponse.json(
          {
            statusCode: 400,
            error: 'bridge_rejected',
            message: 'The bridge refused the request',
          },
          { status: 400 },
        ),
      ),
    );
    const error = await funds.fetchDepositAddresses().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RequestRejectedError);
    expect(error).toMatchObject({
      service: 'backend',
      status: 400,
      code: 'bridge_rejected',
    });
  });
});

test('an address that delivers elsewhere than the trading wallet is refused, none returned', async () => {
  const { funds } = fundsRig(server);
  server.use(
    http.get(`${BRIDGE}/deposit-addresses`, () =>
      HttpResponse.json({
        data: [
          {
            id: 'w',
            chain_type: 'ethereum',
            address: '0x9999999999999999999999999999999999999999',
            destination_chain_type: 'ethereum',
            destination_chain_id: '31337',
            destination_token_address:
              '0x80c12230ce677e6f304027a14780edd2a829ab0c',
            recipient_address: '0x1111111111111111111111111111111111111111',
          },
        ],
      }),
    ),
  );
  await expect(funds.fetchDepositAddresses()).rejects.toMatchObject({
    code: 'unexpected_response',
  });
});

describe('listDepositAssets', () => {
  test('reads the public list and returns minimums as strings', async () => {
    const { funds, calls } = fundsRig(server);
    const assets = await funds.listDepositAssets();
    const read = calls.find((c) => c.path === '/api/bridge/deposit-assets');
    expect(read?.method).toBe('GET');
    expect(assets.find((a) => a.chain === 'base')?.minimumUsd).toBe('1');
  });
});
