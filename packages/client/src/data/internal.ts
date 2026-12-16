// Internal: plumbing shared by the data client and its namespaces. Not re-exported from any
// barrel.

import type { Session } from '../auth/session';
import { AuthRequiredError } from '../core/errors';
import type { CallOptions } from '../core/requestOptions';
import { type DualSchema, parseResponse } from '../core/schema';
import type { Transport } from '../core/transport';
import type { Query } from './params';
import { expandPath, type Route, type RouteKey, routes } from './routes';

/** What a request to one route needs. */
export interface RouteOptions {
  /** Values for the `:name` segments of the route, already validated and encoded. */
  params?: Record<string, string>;
  query?: Query;
}

/** What a read of one route needs: the route's values and the caller's per-call options. */
export interface GetOptions extends RouteOptions {
  /** The caller's timeout, retries and signal. Left out: the transport's defaults. */
  call?: CallOptions;
  /**
   * The SDK's own signal: it cuts the read short (attempts, retries and the waits between them)
   * without replacing the timeout and retries of `call` or the transport's defaults.
   */
  signal?: AbortSignal;
}

/** What a write to one route needs: the route's values and the JSON body. */
export interface PutOptions extends RouteOptions {
  /** Serialized once with `JSON.stringify`. */
  body: unknown;
}

/** What a POST to one route needs: the route's values, the JSON body and its timeout. */
export interface PostOptions extends PutOptions {
  /**
   * `'none'`: sent once. Every caller says it, so a write is never retried by accident; a
   * request that was sent and failed may have been carried out.
   */
  retry: 'none';
  /** The request's timeout in milliseconds. Left out: the transport's default. */
  timeoutMs?: number;
  /** Reads the body of an error answer that the error does not keep. See the transport. */
  onErrorBody?: (status: number, body: unknown) => void;
}

/** What the namespaces get from the client. */
export interface DataDeps {
  /**
   * Sends one GET to the route `key` and checks the answer against `schema`. A `public`
   * route carries no credentials whatever the client holds; a `shared` route carries the
   * client's backend credentials, and fails at once with an `AuthRequiredError` (nothing
   * sent) when the session has neither a signer nor a key.
   */
  get<T>(key: RouteKey, schema: DualSchema<T>, o?: GetOptions): Promise<T>;
  /**
   * Sends one PUT to the route `key`, once: it is never retried, whatever the transport's
   * retries. Credentials as for {@link DataDeps.get}.
   */
  put<T>(key: RouteKey, schema: DualSchema<T>, o: PutOptions): Promise<T>;
  /**
   * Sends one POST to the route `key`, once (`retry: 'none'`, which the caller passes): it is
   * never retried, whatever the transport's retries. Credentials as for {@link DataDeps.get}.
   * Resolves with the answer checked against `schema`.
   */
  post<T>(key: RouteKey, schema: DualSchema<T>, o: PostOptions): Promise<T>;
  /** {@link DataDeps.post}, resolving with the answer unchecked, for an answer the caller ignores. */
  postUnchecked(key: RouteKey, o: PostOptions): Promise<unknown>;
  readonly session: Session | undefined;
}

/**
 * What a `shared` route says when the session cannot get a backend key. It names both ways to
 * give one, as the session's own message does.
 */
export const NO_BACKEND_CREDENTIAL =
  'This request needs a backend API key, but the session has neither a signer nor a key: pass the `signer` option to log in with a wallet, or `credentials: { backend: { apiKey } }` to use an existing key';

/**
 * Whether the session can never produce a backend key: no signer to log in with and no key
 * held. A closed session is left to its own `session_closed` error.
 */
export function cannotAuthenticate(session: Session): boolean {
  return (
    session.toJSON().closed !== true &&
    !session.hasSigner() &&
    !session.hasBackendCredential()
  );
}

/** Builds the deps over a transport. `strict` rejects response fields the schemas do not know. */
export function createDeps(o: {
  transport: Transport;
  session?: Session;
  strict: boolean;
}): DataDeps {
  const { transport, strict, session } = o;

  async function send(
    key: RouteKey,
    method: 'GET' | 'PUT' | 'POST',
    request: GetOptions & Partial<PostOptions>,
  ): Promise<{ data: unknown; path: string }> {
    const route: Route = routes[key];
    if (route.method !== method) {
      throw new Error(`route ${key} is a ${route.method}, not a ${method}`);
    }
    const shared = route.access === 'shared';
    if (shared && session !== undefined && cannotAuthenticate(session)) {
      throw new AuthRequiredError(NO_BACKEND_CREDENTIAL, {
        service: 'backend',
      });
    }
    const path = expandPath(route.path, request.params);
    const data = await transport.request({
      service: 'backend',
      method: route.method,
      path,
      query: request.query,
      auth: shared ? 'backend' : 'none',
      ...(method === 'GET'
        ? {}
        : { body: request.body, retry: request.retry ?? ('none' as const) }),
      ...(request.timeoutMs === undefined
        ? {}
        : { timeoutMs: request.timeoutMs }),
      ...(request.signal === undefined ? {} : { signal: request.signal }),
      ...(request.onErrorBody === undefined
        ? {}
        : { onErrorBody: request.onErrorBody }),
      call: request.call,
    });
    return { data, path };
  }

  return {
    session,
    async get(key, schema, request = {}) {
      const { data, path } = await send(key, 'GET', request);
      return parseResponse(schema, data, { strict, service: 'backend', path });
    },
    async put(key, schema, request) {
      const { data, path } = await send(key, 'PUT', request);
      return parseResponse(schema, data, { strict, service: 'backend', path });
    },
    async post(key, schema, request) {
      const { data, path } = await send(key, 'POST', request);
      return parseResponse(schema, data, { strict, service: 'backend', path });
    },
    async postUnchecked(key, request) {
      const { data } = await send(key, 'POST', request);
      return data;
    },
  };
}
