import type { DatasetSplit } from "../network/Dataset.js";
import type { Label } from "../network/Sample.js";
import { StandardScaler } from "../network/StandardScaler.js";
import { DecisionTree } from "./DecisionTree.js";
import { KNearestNeighbors } from "./KNearestNeighbors.js";
import { accuracy, evaluate, type ClassificationMetrics } from "./metrics.js";

/** Values tried for each classifier on the validation set. */
export interface ComparisonPlan {
  readonly treeDepths: readonly number[];
  readonly treeMinSamplesLeaf: number;
  /** Odd values only, so the vote can never tie. */
  readonly neighbours: readonly number[];
}

/** Validation accuracy for one value of the tuned parameter. */
export interface TuningResult {
  readonly value: number;
  readonly validationAccuracy: number;
}

export interface ClassifierResult {
  readonly name: string;
  /** Short description of the chosen settings, e.g. "depth 4" or "k = 15". */
  readonly settings: string;
  readonly test: ClassificationMetrics;
}

export interface ComparisonReport {
  readonly trainingSamples: number;
  readonly validationSamples: number;
  readonly testSamples: number;
  readonly tree: {
    readonly tuning: readonly TuningResult[];
    readonly maxDepth: number;
    readonly leaves: number;
    /** The first levels of the chosen tree as readable rules. */
    readonly rules: readonly string[];
  };
  readonly neighbours: {
    readonly tuning: readonly TuningResult[];
    readonly k: number;
  };
  /** Test results of every classifier, the neural network first. */
  readonly results: readonly ClassifierResult[];
  /** Accuracy of always answering "home win". */
  readonly baseline: { readonly validation: number; readonly test: number };
}

/** The neural network, already trained, as seen by the comparison. */
export interface TrainedNetwork {
  readonly settings: string;
  /** Classifies rows of raw (not standardized) features. */
  readonly predict: (rows: readonly (readonly number[])[]) => Label[];
}

/**
 * Compares the neural network with a decision tree and k nearest neighbours.
 * The tree depth and k are chosen on the validation set; then each model is
 * trained on the training set and measured once on the same test set.
 */
export class ClassifierComparison {
  constructor(private readonly featureNames: readonly string[]) {}

  run(split: DatasetSplit, plan: ComparisonPlan, network: TrainedNetwork): ComparisonReport {
    const labels = (set: DatasetSplit["train"]) => set.samples.map((sample) => sample.label);
    const trainY = labels(split.train);
    const validationY = labels(split.validation);
    const testY = labels(split.test);

    // The tree uses raw values, so its rules read in real units (metres, line breaks...).
    const raw = { train: split.train.features(), validation: split.validation.features(), test: split.test.features() };

    // k-NN measures distances, so every statistic must be on the same scale.
    const scaler = StandardScaler.fit(raw.train);
    const scaled = {
      train: scaler.transform(raw.train),
      validation: scaler.transform(raw.validation),
      test: scaler.transform(raw.test),
    };

    // 1. Decision tree: choose the depth on the validation set.
    const treeTuning = plan.treeDepths.map((maxDepth) => {
      const tree = new DecisionTree({ maxDepth, minSamplesLeaf: plan.treeMinSamplesLeaf }).fit(raw.train, trainY);
      return { value: maxDepth, validationAccuracy: accuracy(validationY, tree.predictAll(raw.validation)) };
    });
    const maxDepth = bestValue(treeTuning);
    const tree = new DecisionTree({ maxDepth, minSamplesLeaf: plan.treeMinSamplesLeaf }).fit(raw.train, trainY);

    // 2. k-NN: choose k on the validation set.
    const neighbourTuning = plan.neighbours.map((k) => {
      const knn = new KNearestNeighbors(k).fit(scaled.train, trainY);
      return { value: k, validationAccuracy: accuracy(validationY, knn.predictAll(scaled.validation)) };
    });
    const k = bestValue(neighbourTuning);
    const knn = new KNearestNeighbors(k).fit(scaled.train, trainY);

    // 3. The only time the test set is used.
    const results: ClassifierResult[] = [
      { name: "Neural network", settings: network.settings, test: evaluate(testY, network.predict(raw.test)) },
      { name: "Decision tree", settings: `depth ${maxDepth}`, test: evaluate(testY, tree.predictAll(raw.test)) },
      { name: "k-NN", settings: `k = ${k}`, test: evaluate(testY, knn.predictAll(scaled.test)) },
    ];

    return {
      trainingSamples: split.train.size,
      validationSamples: split.validation.size,
      testSamples: split.test.size,
      tree: { tuning: treeTuning, maxDepth, leaves: tree.leaves, rules: tree.describe(this.featureNames, 3) },
      neighbours: { tuning: neighbourTuning, k },
      results,
      baseline: { validation: split.validation.homeWinRate(), test: split.test.homeWinRate() },
    };
  }
}

/** Highest validation accuracy; on a tie, the first (simplest) value in the list. */
function bestValue(tuning: readonly TuningResult[]): number {
  if (tuning.length === 0) throw new Error("Nothing to tune: the list of values is empty.");
  return tuning.reduce((best, current) => (current.validationAccuracy > best.validationAccuracy ? current : best))
    .value;
}
