import { DecisionTreeClassifier } from "ml-cart";
import KNN from "ml-knn";
import type { DatasetSplit } from "../network/Dataset.js";
import type { Label } from "../network/Sample.js";
import { StandardScaler } from "../network/StandardScaler.js";
import { evaluate, type ClassificationMetrics } from "./metrics.js";

/** Values tried for each classifier on the validation set. */
export interface ComparisonPlan {
  readonly treeDepths: readonly number[];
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
  readonly tree: { readonly tuning: readonly TuningResult[]; readonly maxDepth: number };
  readonly neighbours: { readonly tuning: readonly TuningResult[]; readonly k: number };
  /** Test results of every classifier, the neural network first. */
  readonly results: readonly ClassifierResult[];
  /** Accuracy of always answering "home win" on the test set. */
  readonly baselineAccuracy: number;
}

/** The neural network, already trained, as seen by the comparison. */
export interface TrainedNetwork {
  readonly settings: string;
  /** Classifies rows of raw (not standardized) features. */
  readonly predict: (rows: readonly (readonly number[])[]) => Label[];
}

type Rows = number[][];

/** Decision tree (CART, Gini index) from ml-cart. */
function decisionTree(inputs: Rows, labels: Label[], maxDepth: number) {
  const tree = new DecisionTreeClassifier({ maxDepth, minNumSamples: 5 });
  tree.train(inputs, labels);
  return (rows: Rows) => tree.predict(rows) as Label[];
}

/** k nearest neighbours (Euclidean distance, majority vote) from ml-knn. */
function nearestNeighbours(inputs: Rows, labels: Label[], k: number) {
  const knn = new KNN(inputs, labels, { k });
  return (rows: Rows) => knn.predict(rows) as Label[];
}

/**
 * Compares the neural network with a decision tree and k nearest neighbours.
 * The tree depth and k are chosen on the validation set; then each model is
 * trained on the training set and measured once on the same test set.
 */
export function compareClassifiers(split: DatasetSplit, plan: ComparisonPlan, network: TrainedNetwork): ComparisonReport {
  const labels = (set: DatasetSplit["train"]) => set.samples.map((sample) => sample.label);
  const y = { train: labels(split.train), validation: labels(split.validation), test: labels(split.test) };

  // Same standardization as the network: fitted on the training set only.
  // k-NN needs it because it measures distances; the tree does not mind it.
  const scaler = StandardScaler.fit(split.train.features());
  const x = {
    train: scaler.transform(split.train.features()),
    validation: scaler.transform(split.validation.features()),
    test: scaler.transform(split.test.features()),
  };

  const validationAccuracy = (predict: (rows: Rows) => Label[]) => evaluate(y.validation, predict(x.validation)).accuracy;

  // 1. Choose the tree depth and k on the validation set.
  const treeTuning = plan.treeDepths.map((depth) => ({
    value: depth,
    validationAccuracy: validationAccuracy(decisionTree(x.train, y.train, depth)),
  }));
  const neighbourTuning = plan.neighbours.map((k) => ({
    value: k,
    validationAccuracy: validationAccuracy(nearestNeighbours(x.train, y.train, k)),
  }));
  const maxDepth = bestValue(treeTuning);
  const k = bestValue(neighbourTuning);

  // 2. The only time the test set is used.
  const tree = decisionTree(x.train, y.train, maxDepth);
  const knn = nearestNeighbours(x.train, y.train, k);
  const results: ClassifierResult[] = [
    { name: "Neural network", settings: network.settings, test: evaluate(y.test, network.predict(split.test.features())) },
    { name: "Decision tree", settings: `depth ${maxDepth}`, test: evaluate(y.test, tree(x.test)) },
    { name: "k-NN", settings: `k = ${k}`, test: evaluate(y.test, knn(x.test)) },
  ];

  return {
    trainingSamples: split.train.size,
    validationSamples: split.validation.size,
    testSamples: split.test.size,
    tree: { tuning: treeTuning, maxDepth },
    neighbours: { tuning: neighbourTuning, k },
    results,
    baselineAccuracy: split.test.homeWinRate(),
  };
}

/** Highest validation accuracy; on a tie, the first (simplest) value in the list. */
function bestValue(tuning: readonly TuningResult[]): number {
  return tuning.reduce((best, current) => (current.validationAccuracy > best.validationAccuracy ? current : best)).value;
}
