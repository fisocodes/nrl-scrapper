import type { SplitRatios } from "./Dataset.js";
import type { ExperimentPlan } from "./ExperimentRunner.js";
import type { TrainingOptions } from "./Trainer.js";

/** Seed for shuffling matches before the split. Keep it fixed so every run uses the same sets. */
export const SPLIT_SEED = "nrl";

/** 70 % training, 15 % validation, 15 % test. */
export const SPLIT_RATIOS: SplitRatios = { train: 0.7, validation: 0.15 };

export const LEARNING_RATE = 0.001;

export const EXPERIMENT_TRAINING: TrainingOptions = {
  epochs: 200,
  batchSize: 32,
  earlyStoppingPatience: 15,
};

/** Trial-and-error grid: 0, 1 and 2 hidden layers with 4, 8 and 16 neurons, five seeds each. */
export const DEFAULT_EXPERIMENT_PLAN: ExperimentPlan = {
  architectures: [[], [4], [8], [16], [4, 2], [8, 4], [16, 8]],
  seeds: [1, 2, 3, 4, 5],
  learningRate: LEARNING_RATE,
  training: EXPERIMENT_TRAINING,
};

/** Final model: the architecture and epoch count chosen from the experiments. */
export const DEFAULT_FINAL_MODEL = {
  hiddenLayers: [16] as readonly number[],
  epochs: 40,
  seed: 1,
  batchSize: 32,
};
