// Internal: the Stories reads of the data client, by way of the backend's `/api/stories` routes.
// The public reads carry no credentials; the account's stories, boosts and quotes carry the
// backend key. Values are checked by the actions before they get here; each method returns the
// answer as wire.ts reads it.

import { type Paginator, pagePaginator } from '../core/paginate';
import type { CallOptions } from '../core/requestOptions';
import type { DataDeps } from '../data/internal';
import {
  SharedStorySchema,
  type SharedStoryWire,
  StoryBoostsSchema,
  type StoryBoostsWire,
  StoryFixtureMarketsSchema,
  type StoryFixtureMarketsWire,
  StoryFixturePricesSchema,
  type StoryFixturePricesWire,
  StoryFixturesSchema,
  type StoryFixturesWire,
  StoryListSchema,
  StoryPacksSchema,
  type StoryPacksWire,
  StoryQuotePreviewSchema,
  type StoryQuotePreviewWire,
  StoryQuoteSchema,
  type StoryQuoteWire,
  StorySearchSchema,
  type StorySearchWire,
  StoryWinsPageSchema,
  type StoryWinsPageWire,
  type StoryWinWire,
  type StoryWire,
} from './wire';

/** The deepest page of the wins feed. */
export const MAX_WINS_PAGE = 50;

/** The query of `GET /stories/wins`, without the page. */
export interface StoryWinsParams {
  sort?: string;
  period?: string;
  pageSize?: number;
}

/** The query of `GET /stories/mine`, without the page. */
export interface MyStoriesParams {
  status?: string;
  pageSize?: number;
}

/** The query of `GET /stories/quotes/preview`. */
export interface StoryPreviewParams {
  /** `<fixtureId>:<key>` items joined with commas. */
  legs: string;
  /** USD, whole cents. */
  stake?: string;
}

/** The Stories routes. */
export class StoriesApi {
  constructor(private readonly deps: DataDeps) {}

  /** The open fixtures, the limits in force and the sports that take several legs per match. */
  fixtures(call?: CallOptions): Promise<StoryFixturesWire> {
    return this.deps.get('stories.fixtures', StoryFixturesSchema, { call });
  }

  /** The main prices of every open fixture, from one snapshot. */
  fixturePrices(call?: CallOptions): Promise<StoryFixturePricesWire> {
    return this.deps.get('stories.fixturePrices', StoryFixturePricesSchema, {
      call,
    });
  }

  /**
   * The selectable conditions of a fixture.
   *
   * @throws {RequestRejectedError} Status 404 for a fixture that is not open.
   */
  fixtureMarkets(
    fixtureId: string,
    call?: CallOptions,
  ): Promise<StoryFixtureMarketsWire> {
    return this.deps.get('stories.fixtureMarkets', StoryFixtureMarketsSchema, {
      params: { id: encodeURIComponent(fixtureId) },
      call,
    });
  }

  /** The open fixtures, players and coins whose names match `q` (2 to 64 characters). */
  search(q: string, call?: CallOptions): Promise<StorySearchWire> {
    return this.deps.get('stories.search', StorySearchSchema, {
      query: { q },
      call,
    });
  }

  /** The featured packs on sale. */
  packs(call?: CallOptions): Promise<StoryPacksWire> {
    return this.deps.get('stories.packs', StoryPacksSchema, { call });
  }

  /** The public wins feed, a page at a time while `hasMore`, up to {@link MAX_WINS_PAGE}. */
  wins(
    params: StoryWinsParams,
    first: number,
    call?: CallOptions,
  ): Paginator<StoryWinWire> {
    return pagePaginator<StoryWinWire>(async (page) => {
      const raw: StoryWinsPageWire = await this.deps.get(
        'stories.wins',
        StoryWinsPageSchema,
        { query: { ...params, page }, call },
      );
      return {
        items: raw.items,
        hasNext: raw.hasMore && page < MAX_WINS_PAGE,
        raw,
      };
    }, first);
  }

  /**
   * A story shared by link.
   *
   * @throws {RequestRejectedError} Status 404 for an unknown share id.
   */
  shared(shareId: string, call?: CallOptions): Promise<SharedStoryWire> {
    return this.deps.get('stories.shared', SharedStorySchema, {
      params: { shareId: encodeURIComponent(shareId) },
      call,
    });
  }

  /** An indicative price for legs, with the amounts when a stake is given. */
  quotePreview(
    params: StoryPreviewParams,
    call?: CallOptions,
  ): Promise<StoryQuotePreviewWire> {
    return this.deps.get('stories.quotePreview', StoryQuotePreviewSchema, {
      query: { ...params },
      call,
    });
  }

  /** The account's stories, newest first, a page at a time until `total` is reached. */
  mine(
    params: MyStoriesParams,
    first: number,
    call?: CallOptions,
  ): Paginator<StoryWire> {
    return pagePaginator<StoryWire>(async (page) => {
      const raw = await this.deps.get('stories.mine', StoryListSchema, {
        query: { ...params, page },
        call,
      });
      return {
        items: raw.items,
        hasNext: raw.page * raw.pageSize < raw.total,
        raw,
      };
    }, first);
  }

  /** The boosted stories the account can still place today. */
  boosts(call?: CallOptions): Promise<StoryBoostsWire> {
    return this.deps.get('stories.boosts', StoryBoostsSchema, { call });
  }

  /**
   * A quote of the account, or the story placed from it.
   *
   * @throws {RequestRejectedError} Status 404 for a quote that is not the account's.
   */
  quote(quoteId: string, call?: CallOptions): Promise<StoryQuoteWire> {
    return this.deps.get('stories.quote', StoryQuoteSchema, {
      params: { id: quoteId },
      call,
    });
  }
}
