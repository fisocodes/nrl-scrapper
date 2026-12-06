/** Values needed to repeat a normalization later, e.g. when classifying new matches. */
export interface ScalerState {
  readonly means: readonly number[];
  readonly standardDeviations: readonly number[];
}

/**
 * Puts every input on the same scale: z = (x − mean) / standard deviation.
 * Fit it on the training set only, then apply it unchanged to every other set.
 */
export class StandardScaler {
  private constructor(private readonly state: ScalerState) {}

  /** Learns the mean and standard deviation of each column. */
  static fit(rows: readonly (readonly number[])[]): StandardScaler {
    if (rows.length === 0) throw new Error("Cannot fit a scaler on an empty dataset.");

    const columns = rows[0]!.length;
    const means: number[] = [];
    const standardDeviations: number[] = [];

    for (let column = 0; column < columns; column++) {
      const values = rows.map((row) => row[column]!);
      const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
      const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
      means.push(mean);
      // A constant column would divide by zero; leave it unscaled instead.
      standardDeviations.push(Math.sqrt(variance) || 1);
    }

    return new StandardScaler({ means, standardDeviations });
  }

  static fromJSON(state: ScalerState): StandardScaler {
    if (state.means.length !== state.standardDeviations.length) {
      throw new Error("Invalid scaler state: means and standard deviations differ in length.");
    }
    return new StandardScaler(state);
  }

  get size(): number {
    return this.state.means.length;
  }

  transformRow(row: readonly number[]): number[] {
    if (row.length !== this.size) {
      throw new Error(`Expected ${this.size} values, received ${row.length}.`);
    }
    return row.map((value, i) => (value - this.state.means[i]!) / this.state.standardDeviations[i]!);
  }

  transform(rows: readonly (readonly number[])[]): number[][] {
    return rows.map((row) => this.transformRow(row));
  }

  toJSON(): ScalerState {
    return { means: [...this.state.means], standardDeviations: [...this.state.standardDeviations] };
  }
}
