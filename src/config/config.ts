import "dotenv/config";

/** Connection settings for the PostgreSQL database. */
export interface DatabaseConfig {
  readonly host: string;
  readonly port: number;
  readonly database: string;
  readonly user: string;
  readonly password: string;
  readonly ssl: boolean;
}

/** Settings that control how politely NRL.com is scraped. */
export interface ScraperConfig {
  readonly competitionId: number;
  readonly minDelayMs: number;
  readonly maxDelayMs: number;
  readonly requestTimeoutMs: number;
  readonly maxRetries: number;
}

export interface AppConfig {
  readonly database: DatabaseConfig;
  readonly scraper: ScraperConfig;
  /** Folder where the trained model and its metadata are written. */
  readonly artifactsDir: string;
}

type Environment = Record<string, string | undefined>;

function readString(env: Environment, name: string, fallback: string): string {
  const value = env[name];
  return value === undefined || value === "" ? fallback : value;
}

function readNumber(env: Environment, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw === "") return fallback;

  const value = Number(raw);
  if (!Number.isFinite(value)) {
    throw new Error(`Environment variable ${name} must be a number, received "${raw}".`);
  }
  return value;
}

function readBoolean(env: Environment, name: string, fallback: boolean): boolean {
  const raw = env[name];
  if (raw === undefined || raw === "") return fallback;
  return ["1", "true", "yes"].includes(raw.toLowerCase());
}

/**
 * Builds the application configuration from environment variables
 * (loaded from `.env` when present), falling back to local defaults.
 */
export function loadConfig(env: Environment = process.env): AppConfig {
  return {
    database: {
      host: readString(env, "DB_HOST", "localhost"),
      port: readNumber(env, "DB_PORT", 5432),
      database: readString(env, "DB_NAME", "nrl-scrapper"),
      user: readString(env, "DB_USER", "admin"),
      password: readString(env, "DB_PASSWORD", "admin"),
      ssl: readBoolean(env, "DB_SSL", false),
    },
    scraper: {
      competitionId: readNumber(env, "NRL_COMPETITION_ID", 111),
      minDelayMs: readNumber(env, "SCRAPER_MIN_DELAY_MS", 3000),
      maxDelayMs: readNumber(env, "SCRAPER_MAX_DELAY_MS", 5000),
      requestTimeoutMs: readNumber(env, "SCRAPER_TIMEOUT_MS", 15000),
      maxRetries: readNumber(env, "SCRAPER_MAX_RETRIES", 3),
    },
    artifactsDir: readString(env, "ARTIFACTS_DIR", "artifacts"),
  };
}
