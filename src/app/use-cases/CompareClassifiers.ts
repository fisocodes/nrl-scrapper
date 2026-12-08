import { ClassifierComparison, type ComparisonPlan, type ComparisonReport } from "../../classifiers/ClassifierComparison.js";
import { DEFAULT_COMPARISON_PLAN } from "../../classifiers/defaults.js";
import { describeLayers } from "../../network/ModelFactory.js";
import { Predictor } from "../../network/Predictor.js";
import { FEATURE_NAMES } from "../../network/Sample.js";
import { loadDatasetSplit } from "../loadDatasetSplit.js";
import type { ServiceContainer } from "../ServiceContainer.js";

/**
 * Compares the saved neural network with a decision tree and k nearest neighbours
 * on the same training, validation and test sets.
 */
export class CompareClassifiers {
  constructor(private readonly services: ServiceContainer) {}

  async execute(plan: ComparisonPlan = DEFAULT_COMPARISON_PLAN): Promise<ComparisonReport> {
    const { split } = await loadDatasetSplit(this.services.matchRepository);

    const stored = await this.services.modelStore.load();
    if (stored.metadata.trainingSamples !== split.train.size) {
      throw new Error(
        "The saved network was trained on a different set of matches. Run `npm run train` again before comparing.",
      );
    }

    const predictor = Predictor.fromStored(stored);
    const { hiddenLayers, epochs } = stored.metadata;

    try {
      return new ClassifierComparison(FEATURE_NAMES).run(split, plan, {
        settings: `${describeLayers(hiddenLayers)} neurons, ${epochs} epochs`,
        predict: (rows) => predictor.classifyRows(rows),
      });
    } finally {
      stored.model.dispose();
    }
  }
}
