import { bigint, pgTable } from "drizzle-orm/pg-core";

export const teamsTable = pgTable("teams", {
	id: bigint({mode: 'number'}).primaryKey(),
});
