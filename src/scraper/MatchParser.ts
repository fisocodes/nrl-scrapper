import { STATISTIC_KEYS, type MatchRecord, type StatisticKey, type TeamStatistics } from "../domain/match.js";
import type { MatchCentrePage, MatchCentreStatistic } from "./types.js";

/** Title NRL.com gives each statistic in the match centre. */
const STATISTIC_TITLES: Readonly<Record<StatisticKey, string>> = {
  completionRate: "Completion Rate",
  allRunMetres: "All Run Metres",
  postContactMetres: "Post Contact Metres",
  lineBreaks: "Line Breaks",
  tackleBreaks: "Tackle Breaks",
  offloads: "Offloads",
  kickingMetres: "Kicking Metres",
  effectiveTackle: "Effective Tackle %",
  missedTackles: "Missed Tackles",
  errors: "Errors",
  penaltiesConceded: "Penalties Conceded",
};

export class MatchParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MatchParseError";
  }
}

/**
 * Turns the data of a match centre page into a `MatchRecord`.
 * Statistics are looked up by title rather than by position, because the
 * position of each statistic is not guaranteed to be the same in every season.
 */
export class MatchParser {
  parse(page: MatchCentrePage): MatchRecord {
    const { match } = page;

    if (match.matchState !== "FullTime") {
      throw new MatchParseError(`The match is not finished (state: ${match.matchState}).`);
    }
    if (!match.stats) {
      throw new MatchParseError("The match has no statistics.");
    }

    const byTitle = new Map<string, MatchCentreStatistic>(
      match.stats.groups.flatMap((group) => group.stats).map((stat) => [stat.title, stat]),
    );

    const matchId = Number.parseInt(match.matchId, 10);
    if (!Number.isSafeInteger(matchId)) {
      throw new MatchParseError(`Invalid match id "${match.matchId}".`);
    }

    return {
      matchId,
      home: {
        teamId: match.homeTeam.teamId,
        score: match.homeTeam.score,
        statistics: this.readStatistics(byTitle, "homeValue"),
      },
      away: {
        teamId: match.awayTeam.teamId,
        score: match.awayTeam.score,
        statistics: this.readStatistics(byTitle, "awayValue"),
      },
    };
  }

  private readStatistics(
    byTitle: ReadonlyMap<string, MatchCentreStatistic>,
    side: "homeValue" | "awayValue",
  ): TeamStatistics {
    const entries = STATISTIC_KEYS.map((key) => {
      const title = STATISTIC_TITLES[key];
      const value = byTitle.get(title)?.[side]?.value;
      if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new MatchParseError(`Missing statistic "${title}".`);
      }
      return [key, value] as const;
    });
    return Object.fromEntries(entries) as Record<StatisticKey, number>;
  }
}
