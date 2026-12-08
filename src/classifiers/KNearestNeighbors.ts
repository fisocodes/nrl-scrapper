import type { Label } from "../network/Sample.js";

/**
 * k nearest neighbours: to classify a match, find the k training matches
 * whose statistics are closest (Euclidean distance) and take the majority result.
 *
 * Nothing is learned in advance; "training" only stores the examples.
 * The inputs must be standardized first, or the statistics with large numbers
 * (such as run metres) would decide the distance on their own.
 */
export class KNearestNeighbors {
  private inputs: readonly (readonly number[])[] = [];
  private labels: readonly Label[] = [];

  constructor(readonly k: number) {
    if (!Number.isInteger(k) || k < 1) throw new Error("k must be a positive whole number.");
  }

  fit(inputs: readonly (readonly number[])[], labels: readonly Label[]): this {
    if (inputs.length !== labels.length) throw new Error("Inputs and labels differ in length.");
    if (inputs.length < this.k) throw new Error(`Need at least k = ${this.k} training examples.`);
    this.inputs = inputs;
    this.labels = labels;
    return this;
  }

  /** Share of the k neighbours that are home wins: a rough probability of a home win. */
  homeWinShare(row: readonly number[]): number {
    const neighbours = this.inputs
      .map((input, i) => ({ distance: squaredDistance(input, row), label: this.labels[i]! }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, this.k);
    return neighbours.filter((neighbour) => neighbour.label === 1).length / this.k;
  }

  /** Majority vote. With an odd k there can be no tie. */
  predict(row: readonly number[]): Label {
    return this.homeWinShare(row) > 0.5 ? 1 : 0;
  }

  predictAll(rows: readonly (readonly number[])[]): Label[] {
    return rows.map((row) => this.predict(row));
  }
}

/** The square root is left out: it does not change which points are nearest. */
function squaredDistance(a: readonly number[], b: readonly number[]): number {
  return a.reduce((sum, value, i) => sum + (value - b[i]!) ** 2, 0);
}
