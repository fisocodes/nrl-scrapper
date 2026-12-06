/**
 * Domain model shared by every module: the scraper produces these objects,
 * the database stores them and the neural network learns from them.
 */

/**
 * Team statistics used by the classifier, in the order the network receives them.
 * The keys match the column names of the `statistics` table.
 */
export const STATISTIC_KEYS = [
  "completionRate",
  "allRunMetres",
  "postContactMetres",
  "lineBreaks",
  "tackleBreaks",
  "offloads",
  "kickingMetres",
  "effectiveTackle",
  "missedTackles",
  "errors",
  "penaltiesConceded",
] as const;

export type StatisticKey = (typeof STATISTIC_KEYS)[number];

export type TeamStatistics = Readonly<Record<StatisticKey, number>>;

/** What one team did in one match. */
export interface TeamPerformance {
  readonly teamId: number;
  readonly score: number;
  readonly statistics: TeamStatistics;
}

/** A finished match with the performance of both teams. */
export interface MatchRecord {
  readonly matchId: number;
  readonly home: TeamPerformance;
  readonly away: TeamPerformance;
}

export function isDraw(match: MatchRecord): boolean {
  return match.home.score === match.away.score;
}

export function homeTeamWon(match: MatchRecord): boolean {
  return match.home.score > match.away.score;
}
