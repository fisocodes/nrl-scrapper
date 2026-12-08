import type { MatchRecord } from "../domain/match.js";
import type { ModelMetadata, StoredModel } from "./ModelStore.js";
import { FEATURE_NAMES, toFeatures, type Label } from "./Sample.js";
import { StandardScaler } from "./StandardScaler.js";
import { tf } from "./tensorflow.js";

export interface Prediction {
  /** Probability that the home team won, between 0 and 1. */
  readonly homeWinProbability: number;
  readonly predictedWinner: "home" | "away";
}

/** Classifies matches with a trained model, applying the same preprocessing used in training. */
export class Predictor {
  private readonly scaler: StandardScaler;

  constructor(
    private readonly model: tf.LayersModel,
    readonly metadata: ModelMetadata,
  ) {
    if (metadata.features.join() !== FEATURE_NAMES.join()) {
      throw new Error("The saved model was trained with different inputs. Train it again.");
    }
    this.scaler = StandardScaler.fromJSON(metadata.scaler);
  }

  static fromStored({ model, metadata }: StoredModel): Predictor {
    return new Predictor(model, metadata);
  }

  predict(match: MatchRecord): Prediction {
    const input = this.scaler.transformRow(toFeatures(match));
    const probability = tf.tidy(() => {
      const output = this.model.predict(tf.tensor2d([input])) as tf.Tensor;
      return output.dataSync()[0]!;
    });
    return { homeWinProbability: probability, predictedWinner: probability > 0.5 ? "home" : "away" };
  }

  /** Classifies many rows of raw features (home − away) at once: 1 = home win, 0 = away win. */
  classifyRows(rows: readonly (readonly number[])[]): Label[] {
    if (rows.length === 0) return [];
    const probabilities = tf.tidy(() => {
      const output = this.model.predict(tf.tensor2d(this.scaler.transform(rows))) as tf.Tensor;
      return Array.from(output.dataSync());
    });
    return probabilities.map((probability) => (probability > 0.5 ? 1 : 0));
  }
}
