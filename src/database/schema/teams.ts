import { bigint, pgTable } from "drizzle-orm/pg-core";

/** NRL teams, identified by the team id NRL.com uses. */
export const teamsTable = pgTable("teams", {
  id: bigint({ mode: "number" }).primaryKey(),
});
