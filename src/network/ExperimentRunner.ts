import type { DatasetSplit } from "./Dataset.js";
import { describeLayers } from "./ModelFactory.js";
import { StandardScaler } from "./StandardScaler.js";
import { TensorData } from "./TensorData.js";
import { bestEpoch, type Trainer, type TrainingOptions } from "./Trainer.js";

/** A grid of architectures, each trained once per seed. */
export interface ExperimentPlan {
  readonly architectures: readonly (readonly number[])[];
  readonly seeds: readonly number[];
  readonly learningRate: number;
  readonly training: TrainingOptions;
}

/** Result of one training run, read at the epoch with the lowest validation loss. */
export interface RunResult {
  readonly architecture: string;
  readonly seed: number;
  readonly validationLoss: number;
  readonly validationAccuracy: number;
  readonly epoch: number;
}

/** Average of all runs of one architecture. */
export interface ArchitectureSummary {
  readonly architecture: string;
  readonly hiddenLayers: readonly number[];
  readonly meanValidationLoss: number;
  readonly meanValidationAccuracy: number;
  readonly minValidationAccuracy: number;
  readonly maxValidationAccuracy: number;
  readonly meanEpoch: number;
}

export interface ExperimentReport {
  readonly runs: readonly RunResult[];
  readonly summaries: readonly ArchitectureSummary[];
  /** Validation accuracy of always predicting a home win. */
  readonly baselineAccuracy: number;
}

export interface ExperimentListener {
  onRunStart?(architecture: string, seed: number, index: number, total: number): void;
  onRunComplete?(result: RunResult, index: number, total: number): void;
}

/**
 * Runs the trial-and-error phase: trains every architecture with every seed
 * on the training set and compares them on the validation set.
 * The test set is never touched here.
 */
export class ExperimentRunner {
  constructor(private readonly trainer: Trainer) {}

  async run(split: DatasetSplit, plan: ExperimentPlan, listener: ExperimentListener = {}): Promise<ExperimentReport> {
    const scaler = StandardScaler.fit(split.train.features());
    const train = TensorData.from(split.train, scaler);
    const validation = TensorData.from(split.validation, scaler);

    const total = plan.architectures.length * plan.seeds.length;
    const runs: RunResult[] = [];
    const summaries: ArchitectureSummary[] = [];

    try {
      for (const hiddenLayers of plan.architectures) {
        const architecture = describeLayers(hiddenLayers);
        const architectureRuns: RunResult[] = [];

        for (const seed of plan.seeds) {
          const index = runs.length + 1;
          listener.onRunStart?.(architecture, seed, index, total);

          const { model, history } = await this.trainer.train(
            { hiddenLayers, learningRate: plan.learningRate, seed },
            plan.training,
            train,
            validation,
          );
          model.dispose();

          const best = bestEpoch(history);
          const result: RunResult = {
            architecture,
            seed,
            validationLoss: best.validationLoss!,
            validationAccuracy: best.validationAccuracy!,
            epoch: best.epoch,
          };
          runs.push(result);
          architectureRuns.push(result);
          listener.onRunComplete?.(result, index, total);
        }

        summaries.push(summarize(hiddenLayers, architectureRuns));
      }
    } finally {
      train.dispose();
      validation.dispose();
    }

    return { runs, summaries, baselineAccuracy: split.validation.homeWinRate() };
  }
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function summarize(hiddenLayers: readonly number[], runs: readonly RunResult[]): ArchitectureSummary {
  const accuracies = runs.map((run) => run.validationAccuracy);
  return {
    architecture: describeLayers(hiddenLayers),
    hiddenLayers,
    meanValidationLoss: mean(runs.map((run) => run.validationLoss)),
    meanValidationAccuracy: mean(accuracies),
    minValidationAccuracy: Math.min(...accuracies),
    maxValidationAccuracy: Math.max(...accuracies),
    meanEpoch: Math.round(mean(runs.map((run) => run.epoch))),
  };
}
