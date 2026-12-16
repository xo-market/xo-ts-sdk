import type {
  CricketInningsWire as RawCricketInnings,
  CricketMatchFactsWire as RawCricketMatchFacts,
  CricketScorecardRowWire as RawCricketScorecardRow,
  CricketSide as RawCricketSide,
} from '../data/catalogSchemas';

// The public model of a cricket match's facts: the latest scorecard XO holds for a cricket
// event. The figures are the scorer's, as text (`'45'`, `'3.0'` overs, `'150.00'` strike rate).

/** A team of the match. */
export type CricketTeam = {
  /** The scorer's id for the team. */
  id: string;
  /** The team's name. */
  name: string;
  /** The team's logo. */
  logo: string | null;
};

/** A batting or bowling row of an innings' scorecard. A figure not given is `null`. */
export type CricketScorecardRow = {
  /** The scorer's id for the player. */
  playerId: string;
  /** The player's name. */
  name: string;
  /** `batting` or `bowling`, as the scorer says. */
  type: string | null;
  /** How a batter stands, such as `not out`. */
  status: string | null;
  /** Runs scored (batting) or conceded (bowling). */
  runs: string | null;
  /** Balls faced. */
  balls: string | null;
  /** Fours hit. */
  fours: string | null;
  /** Sixes hit. */
  sixes: string | null;
  /** Overs bowled. */
  overs: string | null;
  /** Maiden overs bowled. */
  maidens: string | null;
  /** Wickets taken. */
  wickets: string | null;
  /** Runs per 100 balls faced. */
  strikeRate: string | null;
  /** Runs conceded per over. */
  economy: string | null;
};

/** A wicket of an innings: when it fell, and to whom. */
export type CricketWicket = {
  /** The scorer's id for the wicket. */
  id: string;
  /** The innings' score when it fell, such as `62-1`. */
  score: string | null;
  /** The over it fell in, such as `7.2`. */
  over: string | null;
  /** The bowler's name. */
  bowler: string | null;
  /** The name of the batter out. */
  batter: string | null;
};

/** The extras of an innings, and its total. */
export type CricketExtras = {
  /** The runs from extras. */
  runs: string | null;
  /** The extras by kind, such as `b 1, lb 2, w 2`. */
  text: string | null;
  /** The innings' total. */
  total: string | null;
  /** The overs of the innings. */
  overs: string | null;
};

/** One innings. */
export type CricketInnings = {
  /** The scorer's id for the innings. */
  id: string;
  /** The innings' name, such as `India 1st innings`. */
  label: string;
  /** The {@link CricketTeam.id} of the batting team. */
  teamId: string | null;
  /** The batters. */
  batting: CricketScorecardRow[];
  /** The bowlers. */
  bowling: CricketScorecardRow[];
  /** The fall of wickets. */
  wickets: CricketWicket[];
  /** The extras and the total. `null` until the scorer gives them. */
  extras: CricketExtras | null;
};

/**
 * The latest facts of a cricket match: the teams, toss and venue, the lineups and each innings.
 * A field the scorer has not given yet is `null`; before the match starts, the lineups and the
 * innings are empty.
 */
export type CricketMatchFacts = {
  /** XO's id for the match's event. */
  eventId: string;
  /** When XO took this snapshot, as an ISO 8601 time. */
  updatedAt: string;
  /** Where the match stands, as the scorer says: `NS` (not started), `1st Innings`, `Finished`... */
  status: string | null;
  /** The scorer's note, such as the result. */
  note: string | null;
  /** The format, such as `ODI` or `Test`. */
  format: string | null;
  /** The competition, such as `Big Bash League`. */
  competition: string | null;
  /** The scorer's id for the season. */
  season: string | null;
  /** The round, such as `6th Match`. */
  round: string | null;
  /** The ground. */
  venue: string | null;
  /** Who won the toss, and what they chose. */
  toss: string | null;
  /** The player of the match, once named. */
  playerOfMatch: string | null;
  /** When the match starts, as an ISO 8601 time. */
  startDate: string | null;
  /** The two teams. */
  teams: { home: CricketTeam; away: CricketTeam };
  /** Each team's players, by name. */
  lineups: { home: string[]; away: string[] };
  /** The innings, in order. */
  innings: CricketInnings[];
  /** A player's name to a picture of them. A player without one is left out; empty when XO has none. */
  playerImages: Record<string, string>;
};

function toTeam(raw: RawCricketSide): CricketTeam {
  return { id: raw.id, name: raw.name, logo: raw.logoUrl };
}

function toScorecardRow(raw: RawCricketScorecardRow): CricketScorecardRow {
  return {
    playerId: raw.id,
    name: raw.name,
    type: raw.type,
    status: raw.status,
    runs: raw.runs,
    balls: raw.balls,
    fours: raw.fours,
    sixes: raw.sixes,
    overs: raw.overs,
    maidens: raw.maidens,
    wickets: raw.wickets,
    strikeRate: raw.strikeRate,
    economy: raw.economy,
  };
}

function toInnings(raw: RawCricketInnings): CricketInnings {
  return {
    id: raw.id,
    label: raw.label,
    teamId: raw.teamId,
    batting: raw.batting.map(toScorecardRow),
    bowling: raw.bowling.map(toScorecardRow),
    wickets: raw.wickets.map((wicket) => ({
      id: wicket.id,
      score: wicket.score,
      over: wicket.over,
      bowler: wicket.bowler,
      batter: wicket.batter,
    })),
    extras:
      raw.extras === null
        ? null
        : {
            runs: raw.extras.runs,
            text: raw.extras.text,
            total: raw.extras.total,
            overs: raw.extras.overs,
          },
  };
}

/**
 * Maps a cricket match's snapshot to the {@link CricketMatchFacts} model.
 *
 * @internal
 */
export function toCricketMatchFacts(
  raw: RawCricketMatchFacts,
): CricketMatchFacts {
  return {
    eventId: raw.eventId,
    updatedAt: raw.updatedAt,
    status: raw.status,
    note: raw.note,
    format: raw.format,
    competition: raw.competition,
    season: raw.season,
    round: raw.round,
    venue: raw.venue,
    toss: raw.toss,
    playerOfMatch: raw.playerOfMatch,
    startDate: raw.schedule.startingAt,
    teams: { home: toTeam(raw.teams.home), away: toTeam(raw.teams.away) },
    lineups: { home: [...raw.lineups.home], away: [...raw.lineups.away] },
    innings: raw.innings.map(toInnings),
    playerImages: Object.fromEntries(
      Object.entries(raw.playerImages ?? {}).filter(
        (entry): entry is [string, string] => entry[1] !== null,
      ),
    ),
  };
}
