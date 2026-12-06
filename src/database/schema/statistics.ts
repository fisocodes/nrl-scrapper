import { bigint, decimal, pgTable, primaryKey } from "drizzle-orm/pg-core";
import { matchesTable } from "./matches.js";
import { teamsTable } from "./teams.js";

/** One row per team per match: the final score and the team statistics. */
export const statisticsTable = pgTable(
  "statistics",
  {
    matchId: bigint("match_id", { mode: "number" })
      .references(() => matchesTable.id)
      .notNull(),
    teamId: bigint("team_id", { mode: "number" })
      .references(() => teamsTable.id)
      .notNull(),
    score: decimal({ mode: "number" }).notNull(),
    completionRate: decimal("completion_rate", { mode: "number" }).notNull(),
    allRunMetres: decimal("all_run_metres", { mode: "number" }).notNull(),
    postContactMetres: decimal("post_contact_metres", { mode: "number" }).notNull(),
    lineBreaks: decimal("line_breaks", { mode: "number" }).notNull(),
    tackleBreaks: decimal("tackle_breaks", { mode: "number" }).notNull(),
    offloads: decimal({ mode: "number" }).notNull(),
    kickingMetres: decimal("kicking_metres", { mode: "number" }).notNull(),
    effectiveTackle: decimal("effective_tackle", { mode: "number" }).notNull(),
    missedTackles: decimal("missed_tackles", { mode: "number" }).notNull(),
    errors: decimal({ mode: "number" }).notNull(),
    penaltiesConceded: decimal("penalties_conceded", { mode: "number" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.matchId, table.teamId] })],
);
