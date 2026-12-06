import type { MatchRecord } from "../../domain/match.js";
import { Predictor, type Prediction } from "../../network/Predictor.js";
import type { ServiceContainer } from "../ServiceContainer.js";

export interface Classification {
  readonly match: MatchRecord;
  readonly prediction: Prediction;
}

/** Classifies a stored match with the saved model. */
export class ClassifyMatch {
  private predictor?: Predictor;

  constructor(private readonly services: ServiceContainer) {}

  async execute(matchId: number): Promise<Classification> {
    const match = await this.services.matchRepository.findById(matchId);
    if (!match) {
      throw new Error(`Match ${matchId} is not in the database.`);
    }

    this.predictor ??= Predictor.fromStored(await this.services.modelStore.load());
    return { match, prediction: this.predictor.predict(match) };
  }
}
