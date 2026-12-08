import { ConfusionMatrix } from "ml-confusion-matrix";
import type { Label } from "../network/Sample.js";

/** Counts of a binary classification. "Positive" is a home win (label 1). */
export interface Confusion {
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
  readonly confusion: Confusion;
  readonly homeWin: ClassMetrics;
  readonly awayWin: ClassMetrics;
}

/** Accuracy, confusion matrix, precision and recall, computed with ml-confusion-matrix. */
export function evaluate(actual: readonly Label[], predicted: readonly Label[]): ClassificationMetrics {
  const matrix = ConfusionMatrix.fromLabels([...actual], [...predicted], { labels: [0, 1] });
  const forClass = (label: Label): ClassMetrics => ({
    precision: matrix.getPositivePredictiveValue(label),
    recall: matrix.getTruePositiveRate(label),
  });

  return {
    samples: actual.length,
    accuracy: matrix.getAccuracy(),
    confusion: {
      truePositives: matrix.getTruePositiveCount(1),
      falsePositives: matrix.getFalsePositiveCount(1),
      trueNegatives: matrix.getTrueNegativeCount(1),
      falseNegatives: matrix.getFalseNegativeCount(1),
    },
    homeWin: forClass(1),
    awayWin: forClass(0),
  };
}
