import type { ComparisonPlan } from "./ClassifierComparison.js";

/**
 * Values tried on the validation set: tree depths 1 to 10 (each leaf keeps
 * at least 5 matches) and odd k from 1 to 31.
 */
export const DEFAULT_COMPARISON_PLAN: ComparisonPlan = {
  treeDepths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  treeMinSamplesLeaf: 5,
  neighbours: Array.from({ length: 16 }, (_, i) => 2 * i + 1),
};
