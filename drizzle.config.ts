import { defineConfig } from "drizzle-kit";
import { loadConfig } from "./src/config/config.js";

const { database } = loadConfig();

export default defineConfig({
  out: "./drizzle",
  schema: "./src/database/schema/index.ts",
  dialect: "postgresql",
  dbCredentials: {
    host: database.host,
    port: database.port,
    database: database.database,
    user: database.user,
    password: database.password,
    ssl: database.ssl,
  },
});
