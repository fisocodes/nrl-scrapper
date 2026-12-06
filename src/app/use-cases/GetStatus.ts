import type { DatabaseSummary } from "../../database/MatchRepository.js";
import type { ModelMetadata } from "../../network/ModelStore.js";
import type { ServiceContainer } from "../ServiceContainer.js";

export interface Status {
  readonly database: DatabaseSummary;
  readonly model?: ModelMetadata;
}

/** Reports what is stored: how many matches and teams, and the trained model if there is one. */
export class GetStatus {
  constructor(private readonly services: ServiceContainer) {}

  async execute(): Promise<Status> {
    const [database, model] = await Promise.all([
      this.services.matchRepository.summary(),
      this.services.modelStore.loadMetadata(),
    ]);
    return { database, ...(model ? { model } : {}) };
  }
}
