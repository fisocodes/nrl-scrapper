import { LEARNING_RATE } from "../../network/defaults.js";
import type { ModelMetadata } from "../../network/ModelStore.js";
import { FEATURE_NAMES } from "../../network/Sample.js";
import { StandardScaler } from "../../network/StandardScaler.js";
import { TensorData } from "../../network/TensorData.js";
import type { EpochMetrics } from "../../network/Trainer.js";
import { loadDatasetSplit } from "../loadDatasetSplit.js";
import type { ServiceContainer } from "../ServiceContainer.js";

export interface FinalModelOptions {
  readonly hiddenLayers: readonly number[];
  readonly epochs: number;
  readonly seed: number;
  readonly batchSize: number;
}

/**
 * Trains the chosen architecture for a fixed number of epochs, measures it
 * once on the test set and saves it. Run it only after the experiments.
 */
export class TrainFinalModel {
  constructor(private readonly services: ServiceContainer) {}

  async execute(options: FinalModelOptions, onEpoch?: (metrics: EpochMetrics) => void): Promise<ModelMetadata> {
    const { split } = await loadDatasetSplit(this.services.matchRepository);
    const scaler = StandardScaler.fit(split.train.features());
    const train = TensorData.from(split.train, scaler);
    const test = TensorData.from(split.test, scaler);

    try {
      const { trainer, modelStore } = this.services;
      const { model } = await trainer.train(
        { hiddenLayers: options.hiddenLayers, learningRate: LEARNING_RATE, seed: options.seed },
        { epochs: options.epochs, batchSize: options.batchSize },
        train,
        undefined,
        onEpoch,
      );

      // The only time the test set is used.
      const evaluation = trainer.evaluate(model, test);

      const metadata: ModelMetadata = {
        features: [...FEATURE_NAMES],
        scaler: scaler.toJSON(),
        hiddenLayers: [...options.hiddenLayers],
        learningRate: LEARNING_RATE,
        epochs: options.epochs,
        seed: options.seed,
        trainedAt: new Date().toISOString(),
        trainingSamples: split.train.size,
        test: {
          samples: split.test.size,
          loss: evaluation.loss,
          accuracy: evaluation.accuracy,
          baselineAccuracy: split.test.homeWinRate(),
        },
      };

      await modelStore.save(model, metadata);
      model.dispose();
      return metadata;
    } finally {
      train.dispose();
      test.dispose();
    }
  }
}
