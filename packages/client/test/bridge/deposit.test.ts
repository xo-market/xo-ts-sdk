import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { externalUserIdOf } from '../../src/bridge/funds';
import { RequestRejectedError } from '../../src/core/errors';
import { EXTERNAL_ID, fundsRig, TRADER } from '../helpers/fundsRig';
import { TEST_UNIFOLD_URL } from '../helpers/testEnv';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('fetchDepositAddresses', () => {
  test('posts the trading wallet as recipient and USDC.e on XO as destination', async () => {
    const { funds, calls, usdcE } = fundsRig(server);
    await funds.fetchDepositAddresses();
    const post = calls.find((c) => c.path.endsWith('/deposit_addresses'));
    expect(post?.body).toEqual({
      external_user_id: EXTERNAL_ID,
      destination_chain_type: 'ethereum',
      destination_chain_id: '31337',
      destination_token_address: expect.stringMatching(new RegExp(usdcE, 'i')),
      recipient_address: TRADER,
    });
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

  test('a validation_error from Unifold is a RequestRejectedError from the unifold service', async () => {
    const { funds } = fundsRig(server);
    server.use(
      http.post(`${TEST_UNIFOLD_URL}/v1/public/deposit_addresses`, () =>
        HttpResponse.json(
          { error: { code: 'validation_error', message: 'bad recipient' } },
          { status: 400 },
        ),
      ),
    );
    const error = await funds.fetchDepositAddresses().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RequestRejectedError);
    expect(error).toMatchObject({
      service: 'unifold',
      status: 400,
      code: 'validation_error',
    });
  });
});

test('an address that delivers elsewhere than the trading wallet is refused, none returned', async () => {
  const { funds } = fundsRig(server);
  server.use(
    http.post(`${TEST_UNIFOLD_URL}/v1/public/deposit_addresses`, () =>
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
  test('asks for tokens that land as USDC.e on XO, and returns minimums as strings', async () => {
    const { funds, calls, usdcE } = fundsRig(server);
    const assets = await funds.listDepositAssets();
    const get = calls.find((c) => c.path.endsWith('/supported_deposit_tokens'));
    expect(get?.query.get('destination_chain_id')).toBe('31337');
    expect(get?.query.get('destination_token_address')?.toLowerCase()).toBe(
      usdcE,
    );
    expect(assets.find((a) => a.chain === 'base')?.minimumUsd).toBe('1');
  });
});

describe('externalUserIdOf', () => {
  test('uses the privy id when there is one', () => {
    expect(externalUserIdOf('did:privy:abc', TRADER)).toBe('did:privy:abc');
  });

  test('uses the wallet address when privyId is null or empty', () => {
    expect(externalUserIdOf(null, TRADER)).toBe(TRADER);
    expect(externalUserIdOf('', TRADER)).toBe(TRADER);
  });
});
