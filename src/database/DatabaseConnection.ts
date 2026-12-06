import { drizzle, type PostgresDatabase } from "drizzle-orm/postgres";
import type { DatabaseConfig } from "../config/config.js";

export type Database = PostgresDatabase;

/**
 * Owns a Drizzle database instance and its connection pool.
 * Close it when you are done, or the open pool keeps the process alive.
 */
export class DatabaseConnection {
  private constructor(
    readonly db: Database,
    private readonly closePool: () => Promise<void>,
  ) {}

  static open(config: DatabaseConfig): DatabaseConnection {
    const db = drizzle({
      connection: {
        host: config.host,
        port: config.port,
        database: config.database,
        user: config.user,
        password: config.password,
        ssl: config.ssl,
        // Fail within seconds when the server is down instead of waiting for it to recover.
        reconnect: { acquireTimeoutMs: 5000 },
      },
    });
    return new DatabaseConnection(db, () => db.$client.end());
  }

  /** Wraps an existing Drizzle instance, for example an in-memory database in tests. */
  static fromDatabase(db: Database, close: () => Promise<void> = async () => {}): DatabaseConnection {
    return new DatabaseConnection(db, close);
  }

  async close(): Promise<void> {
    await this.closePool();
  }
}
