import { STATISTIC_KEYS, homeTeamWon, isDraw, type MatchRecord, type StatisticKey } from "../domain/match.js";

/** Names of the network inputs, in order. */
export const FEATURE_NAMES: readonly StatisticKey[] = STATISTIC_KEYS;

/** 1 when the home team won, 0 when the away team won. */
export type Label = 0 | 1;

/**
 * One training example: the statistics of a match as differences
 * (home team minus away team) and who won.
 */
export interface Sample {
  readonly matchId: number;
  readonly features: readonly number[];
  readonly label: Label;
}

/** Converts the two teams' statistics into the network input: home minus away, per statistic. */
export function toFeatures(match: MatchRecord): number[] {
  return FEATURE_NAMES.map((key) => match.home.statistics[key] - match.away.statistics[key]);
}

/** Builds a sample from a match. Draws have no winner, so they return `undefined`. */
export function toSample(match: MatchRecord): Sample | undefined {
  if (isDraw(match)) return undefined;
  return {
    matchId: match.matchId,
    features: toFeatures(match),
    label: homeTeamWon(match) ? 1 : 0,
  };
}
