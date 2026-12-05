import { sql } from "drizzle-orm";
import { bigint, check, pgTable } from "drizzle-orm/pg-core";
import { teamsTable } from "./team.js";

export const matchesTable = pgTable(
  "matches",
  {
    id: bigint({mode: 'number'}).primaryKey(),
    homeTeamId: bigint("home_team_id", {mode: 'number'}).references(() => teamsTable.id).notNull(),
    awayTeamId: bigint("away_team_id", {mode: 'number'}).references(() => teamsTable.id).notNull(),
  },
  table => [
    check("different_teams", sql`${table.awayTeamId} <> ${table.homeTeamId}`)
  ]
);
