import { DEFAULT_EXPERIMENT_PLAN } from "../../network/defaults.js";
import {
  ExperimentRunner,
  type ExperimentListener,
  type ExperimentPlan,
  type ExperimentReport,
} from "../../network/ExperimentRunner.js";
import { loadDatasetSplit } from "../loadDatasetSplit.js";
import type { ServiceContainer } from "../ServiceContainer.js";

export interface ExperimentOutcome extends ExperimentReport {
  readonly trainingSamples: number;
  readonly validationSamples: number;
  readonly drawsRemoved: number;
}

/** Trial-and-error phase: compares architectures on the validation set. */
export class RunExperiments {
  constructor(private readonly services: ServiceContainer) {}

  async execute(
    plan: ExperimentPlan = DEFAULT_EXPERIMENT_PLAN,
    listener?: ExperimentListener,
  ): Promise<ExperimentOutcome> {
    const { split, drawsRemoved } = await loadDatasetSplit(this.services.matchRepository);
    const report = await new ExperimentRunner(this.services.trainer).run(split, plan, listener);

    return {
      ...report,
      trainingSamples: split.train.size,
      validationSamples: split.validation.size,
      drawsRemoved,
    };
  }
}
