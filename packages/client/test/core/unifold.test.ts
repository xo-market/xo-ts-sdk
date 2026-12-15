import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import {
  type EnvironmentConfig,
  production,
  resolveEnvironment,
} from '../../src/core/env';
import { UserInputError, XoError } from '../../src/core/errors';
import { Transport } from '../../src/core/transport';
import { testEnv } from '../helpers/testEnv';

const UNIFOLD = 'https://unifold.xo.test';
const PK = 'pk_test_abc123';
const withUnifold: EnvironmentConfig = resolveEnvironment({
  ...testEnv,
  unifold: { apiUrl: UNIFOLD, publishableKey: PK },
});

function thrownBy(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('environment: unifold', () => {
  test('production has Unifold with a publishable key', () => {
    expect(production.unifold?.apiUrl).toBe('https://api.unifold.io');
    expect(production.unifold?.publishableKey).toMatch(/^pk_live_/);
    expect(Object.isFrozen(production.unifold)).toBe(true);
  });

  test('a custom unifold block is kept in a deep-frozen copy', () => {
    expect(withUnifold.unifold).toEqual({
      apiUrl: UNIFOLD,
      publishableKey: PK,
    });
    expect(Object.isFrozen(withUnifold.unifold)).toBe(true);
  });

  test('a secret key is refused, and the message does not quote it', () => {
    const error = thrownBy(() =>
      resolveEnvironment({
        ...testEnv,
        unifold: { apiUrl: UNIFOLD, publishableKey: 'sk_live_secret' },
      }),
    );
    expect(error).toBeInstanceOf(UserInputError);
    expect((error as Error).message).toContain('never a secret key');
    expect((error as Error).message).not.toContain('sk_live_secret');
  });

  test('a plain-http apiUrl off localhost is refused', () => {
    expect(() =>
      resolveEnvironment({
        ...testEnv,
        unifold: { apiUrl: 'http://unifold.xo.test', publishableKey: PK },
      }),
    ).toThrow(UserInputError);
  });

  test('the 0.5 bridge flag is refused with a pointer to unifold', () => {
    const error = thrownBy(() =>
      resolveEnvironment({
        ...testEnv,
        bridge: true,
      } as unknown as EnvironmentConfig),
    );
    expect(error).toBeInstanceOf(UserInputError);
    expect((error as Error).message).toContain('unifold');
  });
});

describe('transport: the unifold service', () => {
  test('sends x-publishable-key and no authorization header', async () => {
    let seen: Headers | undefined;
    server.use(
      http.get(`${UNIFOLD}/v1/public/x`, ({ request }) => {
        seen = request.headers;
        return HttpResponse.json({ ok: true });
      }),
    );
    const transport = new Transport({ env: withUnifold, version: '9.9.9' });
    await transport.request({
      service: 'unifold',
      method: 'GET',
      path: '/v1/public/x',
    });
    expect(seen?.get('x-publishable-key')).toBe(PK);
    expect(seen?.get('authorization')).toBeNull();
  });

  test('a POST that gets a 503 is not retried', async () => {
    let calls = 0;
    server.use(
      http.post(`${UNIFOLD}/v1/public/y`, () => {
        calls += 1;
        return HttpResponse.json({ message: 'down' }, { status: 503 });
      }),
    );
    const transport = new Transport({ env: withUnifold, version: '9.9.9' });
    await expect(
      transport.request({
        service: 'unifold',
        method: 'POST',
        path: '/v1/public/y',
        body: {},
      }),
    ).rejects.toMatchObject({ service: 'unifold', status: 503 });
    expect(calls).toBe(1);
  });

  test('an environment without unifold fails with bridge_not_available and sends nothing', async () => {
    const transport = new Transport({ env: testEnv, version: '9.9.9' });
    const error = await transport
      .request({ service: 'unifold', method: 'GET', path: '/v1/public/x' })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(XoError);
    expect((error as XoError).code).toBe('bridge_not_available');
  });

  test('credentials other than none are refused for unifold', async () => {
    const transport = new Transport({ env: withUnifold, version: '9.9.9' });
    await expect(
      transport.request({
        service: 'unifold',
        method: 'GET',
        path: '/v1/public/x',
        auth: 'backend',
      }),
    ).rejects.toBeInstanceOf(UserInputError);
  });
});
