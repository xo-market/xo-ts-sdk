// Internal: the Stories answers (wire.ts) as the models of models/stories.ts. Renames follow the
// SDK: an id names its object (`fixtureId`, `packId`, `playerId`), a picture is `image` or `logo`,
// offered odds are `odds`, and a field the service leaves out is `null`.

import {
  addressOf,
  conditionIdOrNull,
  textOrNull,
  tokenIdOf,
  unexpectedField,
} from '../models/convert';
import type {
  SharedStory,
  Story,
  StoryBoosts,
  StoryFixture,
  StoryFixtureMarkets,
  StoryFixturePrices,
  StoryLimits,
  StoryMarket,
  StoryPack,
  StoryPick,
  StoryPlayer,
  StoryPrice,
  StoryQuote,
  StoryQuotePreview,
  StorySearchResults,
  StoryTeam,
  StoryWin,
} from '../models/stories';
import type {
  SharedStoryWire,
  StoryBoardPriceWire,
  StoryBoostsWire,
  StoryConditionRowWire,
  StoryFixtureMarketsWire,
  StoryFixturePricesWire,
  StoryFixturesWire,
  StoryFixtureWire,
  StoryLegWire,
  StoryPackWire,
  StoryPlayerWire,
  StoryQuotePreviewWire,
  StoryQuoteWire,
  StorySearchFixtureWire,
  StorySearchWire,
  StoryTeamWire,
  StoryWinWire,
  StoryWire,
} from './wire';

function teamOf(raw: StoryTeamWire): StoryTeam {
  return {
    id: textOrNull(raw.id),
    name: raw.name,
    shortName: textOrNull(raw.shortName),
    logo: textOrNull(raw.logoUrl),
  };
}

const teamOrNull = (raw: StoryTeamWire | undefined): StoryTeam | null =>
  raw === undefined ? null : teamOf(raw);

function playerOf(raw: StoryPlayerWire): StoryPlayer {
  return {
    playerId: raw.id,
    name: raw.name,
    shortName: textOrNull(raw.shortName),
    side: raw.teamSide,
    image: textOrNull(raw.imageUrl),
  };
}

/** A listed fixture; without team details, its teams are the names it is listed with. */
function fixtureOf(raw: StoryFixtureWire): StoryFixture {
  return {
    fixtureId: raw.id,
    // Only answers from before multi-sport leave the sport out: they were soccer.
    sport: raw.sport ?? 'soccer',
    league: raw.league,
    leagueName: textOrNull(raw.leagueName),
    home:
      raw.home === undefined
        ? teamOf({ name: raw.homeTeam })
        : teamOf(raw.home),
    away:
      raw.away === undefined
        ? teamOf({ name: raw.awayTeam })
        : teamOf(raw.away),
    kickoffAt: raw.kickoffAt,
    closesAt: raw.closesAt,
  };
}

function searchFixtureOf(raw: StorySearchFixtureWire): StoryFixture {
  return {
    fixtureId: raw.fixtureId,
    sport: raw.sport,
    league: raw.league,
    leagueName: textOrNull(raw.leagueName),
    home: teamOf(raw.home),
    away: teamOf(raw.away),
    kickoffAt: raw.kickoffAt,
    closesAt: null,
  };
}

/** @internal */
export function toStoryFixtures(raw: StoryFixturesWire): StoryFixture[] {
  return raw.fixtures.map(fixtureOf);
}

/** @internal */
export function toStoryLimits(raw: StoryFixturesWire): StoryLimits {
  const { limits } = raw;
  return {
    minStake: limits.minStake,
    maxStake: limits.maxStake,
    minLegs: limits.minConditions,
    maxLegs: limits.maxConditions,
    minOdds: limits.minOdds,
    maxOdds: limits.maxOdds,
    maxPayout: limits.maxReturn,
    closeLeadMinutes: raw.closeLeadMinutes,
    windowDays: raw.windowDays,
    sameMatchSports: [...raw.sameGameSports],
  };
}

function marketOf(raw: StoryConditionRowWire): StoryMarket {
  return {
    key: raw.key,
    label: raw.label,
    market: raw.condition.market,
    period: raw.condition.period,
    line: raw.condition.line ?? null,
    odds: raw.indicativePrice ?? null,
    available: raw.available,
    unavailableReason: raw.unavailableReason ?? null,
    player: raw.player === undefined ? null : playerOf(raw.player),
    combinesOnSameMatch: raw.sameGameCombinable !== false,
  };
}

/** @internal */
export function toStoryFixtureMarkets(
  raw: StoryFixtureMarketsWire,
): StoryFixtureMarkets {
  return {
    fixtureId: raw.fixtureId,
    home: teamOrNull(raw.home),
    away: teamOrNull(raw.away),
    leagueName: textOrNull(raw.league),
    markets: raw.conditions.map(marketOf),
    players: raw.players.map(playerOf),
  };
}

function priceOf(raw: StoryBoardPriceWire): StoryPrice {
  return {
    key: raw.key,
    label: raw.label,
    odds: raw.price,
    available: raw.available,
    unavailableReason: raw.unavailableReason ?? null,
  };
}

/** @internal */
export function toStoryFixturePrices(
  raw: StoryFixturePricesWire,
): StoryFixturePrices {
  return {
    fixtures: raw.fixtures.map((fixture) => ({
      fixtureId: fixture.fixtureId,
      phase: fixture.phase,
      winner: fixture.result.map((price) => ({
        selection: price.selection,
        ...priceOf(price),
      })),
      total:
        fixture.total === undefined
          ? null
          : {
              line: fixture.total.line,
              over: priceOf(fixture.total.over),
              under: priceOf(fixture.total.under),
            },
      spread:
        fixture.spread === undefined
          ? null
          : {
              line: fixture.spread.line,
              home: priceOf(fixture.spread.home),
              away: priceOf(fixture.spread.away),
            },
    })),
    pricedAt: raw.pricedAt,
    truncated: raw.truncated,
  };
}

/** @internal */
export function toStorySearchResults(raw: StorySearchWire): StorySearchResults {
  return {
    fixtures: raw.fixtures.map(searchFixtureOf),
    players: (raw.players ?? []).map((player) => ({
      fixtureId: player.fixtureId,
      name: player.name,
    })),
    coins: raw.coins.map((coin) => coin.asset),
  };
}

/** @internal */
export function toStoryPack(raw: StoryPackWire): StoryPack {
  return {
    packId: raw.id,
    name: raw.name,
    picks: raw.picks.map((pick) => ({
      fixtureId: pick.fixtureId,
      key: pick.key,
      label: textOrNull(pick.label),
      fixtureName: textOrNull(pick.fixtureName),
      sport: pick.category ?? null,
      kickoffAt: pick.kickoffAt ?? null,
      home: teamOrNull(pick.home),
      away: teamOrNull(pick.away),
      playerSide: pick.teamSide ?? null,
      playerImage: textOrNull(pick.playerImageUrl),
    })),
    startsAt: raw.startsAt,
    endsAt: raw.endsAt,
    capacity: raw.capacity,
    seatsLeft: raw.seatsLeft,
    soldOutAt: raw.soldOutAt,
    firstKickoffAt: raw.firstKickoffAt,
    stake: raw.stake,
    baseOdds: raw.baseOdds,
    odds: raw.oddsShown,
    boost: raw.boost,
    payout: raw.payout,
    pricedAt: raw.pricedAt,
  };
}

/** @internal */
export function toStoryWin(raw: StoryWinWire): StoryWin {
  return {
    storyId: raw.storyId,
    user: {
      username: raw.user.username,
      profileImage: raw.user.avatarUrl,
    },
    odds: raw.odds,
    stake: raw.stake,
    payout: raw.payout,
    wonAt: raw.wonAt,
    legs: raw.legs.map((leg) => ({
      label: leg.label,
      fixtureName: leg.fixtureName,
      sport: leg.category,
      home: teamOrNull(leg.home),
      away: teamOrNull(leg.away),
      asset: textOrNull(leg.asset),
      result: leg.result,
      score: leg.score === undefined ? null : { ...leg.score },
    })),
  };
}

function pickOf(raw: StoryLegWire): StoryPick {
  return {
    fixtureId: raw.fixtureId,
    key: raw.conditionKey,
    label: raw.label,
    period: raw.period,
    kickoffAt: raw.kickoffAt,
    odds: raw.legOdds,
    result: raw.result,
    sport: raw.category,
    home: teamOrNull(raw.home),
    away: teamOrNull(raw.away),
    score: raw.score === undefined ? null : { ...raw.score },
    live: raw.live === undefined ? null : { ...raw.live },
  };
}

/** @internal */
export function toSharedStory(raw: SharedStoryWire): SharedStory {
  return {
    shareId: raw.shareId,
    status: raw.status,
    proposed: raw.proposed,
    packName: textOrNull(raw.packName),
    baseOdds: raw.baseOdds ?? null,
    boost: raw.boost ?? null,
    odds: raw.oddsShown,
    stake: raw.stake,
    payout: raw.payout,
    createdAt: raw.createdAt,
    resolvedAt: raw.resolvedAt,
    legs: raw.legs.map(pickOf),
  };
}

/** The winning side of a market: outcome 0 is Yes, 1 is No. */
function sideOf(outcome: number | null): 'yes' | 'no' | null {
  return outcome === 0 ? 'yes' : outcome === 1 ? 'no' : null;
}

/** @internal */
export function toStory(raw: StoryWire): Story {
  const { market, position, claim, pnl } = raw;
  return {
    quoteId: raw.quoteId,
    packId: textOrNull(raw.packId),
    packName: textOrNull(raw.packName),
    conditionId: conditionIdOrNull(raw.conditionId),
    status: raw.status,
    proposed: raw.proposed,
    legs: raw.legs.map(pickOf),
    stake: raw.stake,
    debit: raw.debit,
    payout: raw.payout,
    odds: raw.oddsShown,
    baseOdds: raw.baseOdds ?? null,
    boost: raw.boost ?? null,
    createdAt: raw.createdAt,
    resolvedAt: raw.resolvedAt,
    closedAt: raw.closedAt,
    refundAmount: raw.refundAmount,
    tokenIds:
      raw.tokenIds === null
        ? null
        : { yes: tokenIdOf(raw.tokenIds.yes), no: tokenIdOf(raw.tokenIds.no) },
    collateral: addressOf(raw.collateral),
    market:
      market === null
        ? null
        : {
            status: market.status,
            winningOutcome: sideOf(market.winningOutcome),
            resolvedAt: market.resolvedAt,
            closedAt: market.closedAt,
            title: market.title,
            resolution: market.resolution,
            refundPayout:
              market.refundPayout === null ? null : { ...market.refundPayout },
          },
    position: position === null ? null : { ...position },
    claim: { ...claim },
    pnl: { ...pnl },
    indexedAt: raw.indexedAt,
  };
}

/**
 * @throws {UnexpectedResponseError} When an accepted quote comes without its story, or a quote
 *   not accepted yet without its stake or legs.
 * @internal
 */
export function toStoryQuote(raw: StoryQuoteWire): StoryQuote {
  const packId = textOrNull(raw.packId);
  if (raw.story !== undefined) {
    return {
      quoteId: raw.quoteId,
      packId,
      state: raw.state,
      story: toStory(raw.story),
      failureReason: raw.story.failureReason,
    };
  }
  if (raw.state !== 'QUOTED') {
    throw unexpectedField('story', 'a story', 'backend');
  }
  if (raw.stake === undefined || raw.legs === undefined) {
    throw unexpectedField('legs', 'the legs and stake of a quote', 'backend');
  }
  return {
    quoteId: raw.quoteId,
    packId,
    state: 'QUOTED',
    story: null,
    stake: raw.stake,
    debit: raw.debit ?? null,
    payout: raw.payout ?? null,
    price: raw.price ?? null,
    expiresAt: raw.expiresAt ?? null,
    expired: raw.expired ?? false,
    legs: raw.legs.map((leg) => ({
      fixtureId: leg.fixtureId,
      key: leg.conditionKey,
    })),
  };
}

/** @internal */
export function toStoryQuotePreview(
  raw: StoryQuotePreviewWire,
): StoryQuotePreview {
  return {
    odds: raw.oddsShown,
    baseOdds: raw.baseOdds,
    boost: raw.boost,
    capped: raw.capped,
    price: raw.price ?? null,
    shares: raw.shares ?? null,
    payout: raw.payout ?? null,
    debit: raw.debit ?? null,
    legs: raw.legs.map((leg) => ({
      fixtureId: leg.fixtureId,
      key: leg.conditionKey,
      label: leg.label,
      odds: leg.odds,
    })),
    warnings: [...raw.warnings],
    pricedAt: raw.pricedAt,
  };
}

/** @internal */
export function toStoryBoosts(raw: StoryBoostsWire): StoryBoosts {
  return {
    enabled: raw.enabled,
    perDay: raw.perDay,
    usedToday: raw.usedToday,
    left: raw.left,
    budgetExhausted: raw.budgetExhausted,
    resetsAt: raw.resetsAt,
    curve: raw.curve === undefined ? null : { ...raw.curve },
  };
}
