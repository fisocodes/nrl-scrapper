import seedrandom from "seedrandom";
import type { MatchRecord } from "../domain/match.js";
import { toSample, type Sample } from "./Sample.js";

export interface SplitRatios {
  readonly train: number;
  readonly validation: number;
  // The test set takes whatever is left.
}

export interface DatasetSplit {
  readonly train: Dataset;
  readonly validation: Dataset;
  readonly test: Dataset;
}

/** An immutable list of samples with the operations needed to prepare training data. */
export class Dataset {
  constructor(readonly samples: readonly Sample[]) {}

  /** Builds a dataset from stored matches, leaving out draws. */
  static fromMatches(matches: readonly MatchRecord[]): { dataset: Dataset; drawsRemoved: number } {
    const samples = matches.map(toSample).filter((sample): sample is Sample => sample !== undefined);
    return { dataset: new Dataset(samples), drawsRemoved: matches.length - samples.length };
  }

  get size(): number {
    return this.samples.length;
  }

  /** Share of matches won by the home team: the accuracy of always predicting "home wins". */
  homeWinRate(): number {
    if (this.size === 0) return 0;
    return this.samples.filter((sample) => sample.label === 1).length / this.size;
  }

  /** Returns a shuffled copy. The same seed always gives the same order (Fisher–Yates shuffle). */
  shuffle(seed: string): Dataset {
    const random = seedrandom(seed);
    const samples = [...this.samples];
    for (let i = samples.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [samples[i], samples[j]] = [samples[j]!, samples[i]!];
    }
    return new Dataset(samples);
  }

  /** Shuffles with the given seed and cuts the result into training, validation and test sets. */
  split(ratios: SplitRatios, seed: string): DatasetSplit {
    if (ratios.train <= 0 || ratios.validation < 0 || ratios.train + ratios.validation >= 1) {
      throw new Error("Split ratios must leave room for a test set.");
    }

    const { samples } = this.shuffle(seed);
    const trainEnd = Math.floor(samples.length * ratios.train);
    const validationEnd = Math.floor(samples.length * (ratios.train + ratios.validation));

    return {
      train: new Dataset(samples.slice(0, trainEnd)),
      validation: new Dataset(samples.slice(trainEnd, validationEnd)),
      test: new Dataset(samples.slice(validationEnd)),
    };
  }

  features(): number[][] {
    return this.samples.map((sample) => [...sample.features]);
  }

  labels(): number[][] {
    return this.samples.map((sample) => [sample.label]);
  }
}
