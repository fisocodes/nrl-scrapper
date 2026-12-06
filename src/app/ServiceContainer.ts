import path from "node:path";
import { loadConfig, type AppConfig } from "../config/config.js";
import { DatabaseConnection } from "../database/DatabaseConnection.js";
import { MatchRepository } from "../database/MatchRepository.js";
import { ModelFactory } from "../network/ModelFactory.js";
import { ModelStore } from "../network/ModelStore.js";
import { FEATURE_NAMES } from "../network/Sample.js";
import { Trainer } from "../network/Trainer.js";
import { MatchParser } from "../scraper/MatchParser.js";
import { NrlClient } from "../scraper/NrlClient.js";
import { NrlScraper } from "../scraper/NrlScraper.js";

/**
 * Creates and wires the application's services (dependency injection container).
 * Each service is built the first time it is requested and then reused,
 * so a command that never touches the database never opens a connection.
 */
export class ServiceContainer {
  private readonly instances = new Map<string, unknown>();

  /**
   * @param config Application settings; read from the environment by default.
   * @param connection An already open database, for example an in-memory one in tests.
   */
  constructor(
    readonly config: AppConfig = loadConfig(),
    private connection?: DatabaseConnection,
  ) {}

  get matchRepository(): MatchRepository {
    return this.single("matchRepository", () => new MatchRepository(this.database().db));
  }

  get scraper(): NrlScraper {
    return this.single(
      "scraper",
      () => new NrlScraper(new NrlClient(this.config.scraper), new MatchParser(), this.matchRepository),
    );
  }

  get trainer(): Trainer {
    return this.single("trainer", () => new Trainer(new ModelFactory(FEATURE_NAMES.length)));
  }

  get modelStore(): ModelStore {
    return this.single("modelStore", () => new ModelStore(path.join(this.config.artifactsDir, "model")));
  }

  /** Releases external resources. Call it before the process exits. */
  async dispose(): Promise<void> {
    await this.connection?.close();
    this.connection = undefined;
    this.instances.clear();
  }

  private database(): DatabaseConnection {
    this.connection ??= DatabaseConnection.open(this.config.database);
    return this.connection;
  }

  private single<T>(key: string, create: () => T): T {
    if (!this.instances.has(key)) this.instances.set(key, create());
    return this.instances.get(key) as T;
  }
}
