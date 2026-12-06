import { and, asc, count, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  STATISTIC_KEYS,
  type MatchRecord,
  type StatisticKey,
  type TeamPerformance,
} from "../domain/match.js";
import type { Database } from "./DatabaseConnection.js";
import { matchesTable, statisticsTable, teamsTable } from "./schema/index.js";

type StatisticsRow = typeof statisticsTable.$inferSelect;

/** Summary of what the database currently holds. */
export interface DatabaseSummary {
  readonly matches: number;
  readonly teams: number;
}

/**
 * Repository for matches and their statistics.
 * Hides the table layout so the rest of the application works with `MatchRecord` objects.
 */
export class MatchRepository {
  private readonly homeStatistics = alias(statisticsTable, "home_statistics");
  private readonly awayStatistics = alias(statisticsTable, "away_statistics");

  constructor(private readonly db: Database) {}

  /**
   * Stores a match, both teams and both rows of statistics in one transaction.
   * Rows that already exist are left untouched, so the scraper can be run again safely.
   * Returns `false` when the match was already stored.
   */
  async save(match: MatchRecord): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      await tx
        .insert(teamsTable)
        .values([{ id: match.home.teamId }, { id: match.away.teamId }])
        .onConflictDoNothing();

      const inserted = await tx
        .insert(matchesTable)
        .values({ id: match.matchId, homeTeamId: match.home.teamId, awayTeamId: match.away.teamId })
        .onConflictDoNothing()
        .returning({ id: matchesTable.id });

      await tx
        .insert(statisticsTable)
        .values([toRow(match.matchId, match.home), toRow(match.matchId, match.away)])
        .onConflictDoNothing();

      return inserted.length > 0;
    });
  }

  /** Every match that has statistics for both teams, ordered by match id. */
  async findAll(): Promise<MatchRecord[]> {
    const rows = await this.selectMatches().orderBy(asc(matchesTable.id));
    return rows.map((row) => toMatchRecord(row.home, row.away));
  }

  async findById(matchId: number): Promise<MatchRecord | undefined> {
    const [row] = await this.selectMatches().where(eq(matchesTable.id, matchId));
    return row ? toMatchRecord(row.home, row.away) : undefined;
  }

  async summary(): Promise<DatabaseSummary> {
    const [matches] = await this.db.select({ value: count() }).from(matchesTable);
    const [teams] = await this.db.select({ value: count() }).from(teamsTable);
    return { matches: matches?.value ?? 0, teams: teams?.value ?? 0 };
  }

  /** Joins each match with the statistics of its home team and of its away team. */
  private selectMatches() {
    const home = this.homeStatistics;
    const away = this.awayStatistics;

    return this.db
      .select({ home, away })
      .from(matchesTable)
      .innerJoin(home, and(eq(home.matchId, matchesTable.id), eq(home.teamId, matchesTable.homeTeamId)))
      .innerJoin(away, and(eq(away.matchId, matchesTable.id), eq(away.teamId, matchesTable.awayTeamId)))
      .$dynamic();
  }
}

function toRow(matchId: number, team: TeamPerformance): StatisticsRow {
  return { matchId, teamId: team.teamId, score: team.score, ...team.statistics };
}

function toPerformance(row: StatisticsRow): TeamPerformance {
  const statistics = Object.fromEntries(STATISTIC_KEYS.map((key) => [key, row[key]])) as Record<
    StatisticKey,
    number
  >;
  return { teamId: row.teamId, score: row.score, statistics };
}

function toMatchRecord(home: StatisticsRow, away: StatisticsRow): MatchRecord {
  return { matchId: home.matchId, home: toPerformance(home), away: toPerformance(away) };
}
