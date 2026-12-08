import type { Label } from "../network/Sample.js";

/**
 * Counts of a binary classification. "Positive" is a home win (label 1).
 * Rows are the true class, columns the predicted class.
 */
export interface ConfusionMatrix {
  /** Home win predicted as home win. */
  readonly truePositives: number;
  /** Away win predicted as home win. */
  readonly falsePositives: number;
  /** Away win predicted as away win. */
  readonly trueNegatives: number;
  /** Home win predicted as away win. */
  readonly falseNegatives: number;
}

/** Precision and recall (sensitivity) of one class. */
export interface ClassMetrics {
  readonly precision: number;
  readonly recall: number;
}

export interface ClassificationMetrics {
  readonly samples: number;
  readonly accuracy: number;
  readonly confusion: ConfusionMatrix;
  readonly homeWin: ClassMetrics;
  readonly awayWin: ClassMetrics;
}

export function confusionMatrix(actual: readonly Label[], predicted: readonly Label[]): ConfusionMatrix {
  if (actual.length !== predicted.length) throw new Error("Actual and predicted labels differ in length.");

  let truePositives = 0;
  let falsePositives = 0;
  let trueNegatives = 0;
  let falseNegatives = 0;

  actual.forEach((label, i) => {
    const prediction = predicted[i];
    if (label === 1 && prediction === 1) truePositives++;
    else if (label === 0 && prediction === 1) falsePositives++;
    else if (label === 0 && prediction === 0) trueNegatives++;
    else falseNegatives++;
  });

  return { truePositives, falsePositives, trueNegatives, falseNegatives };
}

/** Share of correct answers. */
export function accuracy(actual: readonly Label[], predicted: readonly Label[]): number {
  if (actual.length === 0) return 0;
  return actual.filter((label, i) => label === predicted[i]).length / actual.length;
}

const ratio = (part: number, whole: number) => (whole === 0 ? 0 : part / whole);

export function evaluate(actual: readonly Label[], predicted: readonly Label[]): ClassificationMetrics {
  const confusion = confusionMatrix(actual, predicted);
  const { truePositives: tp, falsePositives: fp, trueNegatives: tn, falseNegatives: fn } = confusion;

  return {
    samples: actual.length,
    accuracy: accuracy(actual, predicted),
    confusion,
    homeWin: { precision: ratio(tp, tp + fp), recall: ratio(tp, tp + fn) },
    awayWin: { precision: ratio(tn, tn + fn), recall: ratio(tn, tn + fp) },
  };
}
