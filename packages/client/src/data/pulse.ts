import { UserInputError } from '../core/errors';
import type { Paginator } from '../core/paginate';
import type { CallOptions } from '../core/requestOptions';
import {
  type PulseMarket,
  PulseMarketSchema,
  PulseMarketsPageSchema,
  PulseMarketsSchema,
} from './catalogSchemas';
import type { DataDeps } from './internal';
import { paged, singlePage } from './pages';
import {
  PULSE_MAX_PAGE,
  type PulseFeedPointsParams,
  type PulseListParams,
  type PulseRoundsParams,
  pulseFeedPointsQuery,
  pulseKeySegment,
  pulseListQuery,
  pulseRoundsQuery,
  slugSegment,
} from './params';
import {
  PulseBoardSchema,
  type PulseBoardSeries,
  type PulseEvent,
  PulseEventSchema,
  type PulseEvents,
  PulseEventsSchema,
  type PulseFeedPoints,
  PulseFeedPointsSchema,
  type PulseSeries,
  PulseSeriesSchema,
} from './pulseSchemas';

/** The most keys one batch call takes: an SDK guard, the backend has no limit. */
const MAX_BATCH = 100;

/** The pulse markets (short, recurring markets on a price), their series and their rounds. */
export class PulseApi {
  /** @internal Made by `DataClient`, which owns the transport and the session. */
  constructor(private readonly deps: DataDeps) {}

  /**
   * Pulse markets (`GET /pulse/markets`), newest first. Use `status: 'ACTIVE'` for the
   * running ones and `'RESOLVED'` or `'CLOSED'` for past ones. The route pages by
   * `page`/`limit`; `Page.raw` carries its `{ page, limit, total, totalPages, ... }` meta.
   *
   * @throws {UserInputError} At once, for an unknown param or a bad value (`limit` is 1
   *   to 100).
   */
  list(params?: PulseListParams, call?: CallOptions): Paginator<PulseMarket> {
    return paged(
      this.deps,
      'pulse.list',
      PulseMarketsPageSchema,
      pulseListQuery(params),
      { ceiling: PULSE_MAX_PAGE, call },
    );
  }

  /**
   * Several pulse markets by address or condition id in one request
   * (`GET /pulse/markets/batch?addresses=`). One page. The service answers a market once
   * per key it is known by, so its answer can repeat a market. The items list each market
   * once (by `id`); `Page.raw` is the answer as the client parsed it, repeats included.
   * An empty list asks nothing.
   *
   * At most 100 keys per call is the SDK's own guard (the backend takes any number, but they
   * travel in the URL). Call it again for more.
   *
   * @throws {UserInputError} At once, when `addresses` is not an array of at most 100
   *   addresses (`0x` and 40 hex digits) or condition ids (`0x` and 64).
   */
  batch(
    addresses: readonly string[],
    call?: CallOptions,
  ): Paginator<PulseMarket> {
    if (!Array.isArray(addresses) || addresses.length > MAX_BATCH) {
      throw new UserInputError(
        `pulse.batch: addresses must be an array of at most ${MAX_BATCH} addresses (an SDK limit: call it again for more)`,
      );
    }
    const keys = Array.from(addresses as readonly unknown[], (address, index) =>
      pulseKeySegment(address, `addresses[${index}]`),
    );
    if (keys.length === 0) {
      return singlePage(
        async () => [] as PulseMarket[],
        (raw) => raw,
      );
    }
    const query = { addresses: keys.join(',') };
    return singlePage(
      () => this.deps.get('pulse.batch', PulseMarketsSchema, { query, call }),
      (raw) => {
        const seen = new Set<number>();
        return raw.filter((market) => {
          if (seen.has(market.id)) {
            return false;
          }
          seen.add(market.id);
          return true;
        });
      },
    );
  }

  /**
   * One pulse market by its on-chain address or condition id
   * (`GET /pulse/markets/:address`).
   *
   * @throws {RequestRejectedError} Status 404, when there is no such market.
   */
  async get(address: string, call?: CallOptions): Promise<PulseMarket> {
    return this.deps.get('pulse.get', PulseMarketSchema, {
      params: { address: pulseKeySegment(address) },
      call,
    });
  }

  /** Every running series with its live round and the one before (`GET /pulse/board`). */
  async board(call?: CallOptions): Promise<PulseBoardSeries[]> {
    const { series } = await this.deps.get('pulse.board', PulseBoardSchema, {
      call,
    });
    return series;
  }

  /**
   * One series with its recent, live and next rounds (`GET /pulse/series/:slug`).
   *
   * @throws {RequestRejectedError} Status 404, when there is no such series.
   */
  async series(slug: string, call?: CallOptions): Promise<PulseSeries> {
    return this.deps.get('pulse.series', PulseSeriesSchema, {
      params: { slug: slugSegment(slug) },
      call,
    });
  }

  /**
   * One answer of the rounds of a series in a time range, newest first (`GET /pulse/events`).
   * The route has no cursor: for the rounds before these, ask again with the last `startsAt`
   * as `to`.
   *
   * @throws {UserInputError} For an unknown param or a bad value (`limit` is 1 to 200).
   * @throws {RequestRejectedError} Status 404, when there is no such series; status 400, for a
   *   range that is empty or longer than 31 days.
   */
  async rounds(
    params: PulseRoundsParams,
    call?: CallOptions,
  ): Promise<PulseEvents> {
    return this.deps.get('pulse.rounds', PulseEventsSchema, {
      query: pulseRoundsQuery(params),
      call,
    });
  }

  /**
   * One round with its series (`GET /pulse/events/slug/:slug`). A round that is still to come is
   * answered as `scheduled`, even before it exists.
   *
   * @throws {RequestRejectedError} Status 404, when there is no such round.
   */
  async round(slug: string, call?: CallOptions): Promise<PulseEvent> {
    return this.deps.get('pulse.round', PulseEventSchema, {
      params: { slug: slugSegment(slug) },
      call,
    });
  }

  /**
   * The recent prices of up to 20 feeds, in the order asked for (`GET /pulse/feeds/points`).
   *
   * @throws {UserInputError} For an unknown param or a bad value.
   * @throws {RequestRejectedError} Status 400, for a method that does not exist or a `from` too
   *   far back.
   */
  async feedPoints(
    params: PulseFeedPointsParams,
    call?: CallOptions,
  ): Promise<PulseFeedPoints[]> {
    const { feeds } = await this.deps.get(
      'pulse.feedPoints',
      PulseFeedPointsSchema,
      { query: pulseFeedPointsQuery(params), call },
    );
    return feeds;
  }
}
