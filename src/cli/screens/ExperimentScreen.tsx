import { useState } from "react";
import { Box, Text } from "ink";
import { RunExperiments } from "../../app/use-cases/RunExperiments.js";
import { DEFAULT_EXPERIMENT_PLAN } from "../../network/defaults.js";
import type { ArchitectureSummary, RunResult } from "../../network/ExperimentRunner.js";
import { ErrorMessage, KeyHints } from "../components/Messages.js";
import { Field, Panel } from "../components/Panel.js";
import { ProgressBar } from "../components/ProgressBar.js";
import { Spinner } from "../components/Spinner.js";
import { Table, type Column } from "../components/Table.js";
import { useFinish, useScreen } from "../context.js";
import { useTask } from "../hooks/useTask.js";
import { formatPercent, theme } from "../theme.js";

const SUMMARY_COLUMNS: readonly Column<ArchitectureSummary>[] = [
  { header: "Hidden layers", value: (row) => row.architecture },
  { header: "Val loss", value: (row) => row.meanValidationLoss.toFixed(4), align: "right" },
  { header: "Val accuracy", value: (row) => formatPercent(row.meanValidationAccuracy), align: "right" },
  {
    header: "Range",
    value: (row) => `${formatPercent(row.minValidationAccuracy)} – ${formatPercent(row.maxValidationAccuracy)}`,
    align: "right",
  },
  { header: "Epoch", value: (row) => String(row.meanEpoch), align: "right" },
];

export function ExperimentScreen() {
  const { services, interactive } = useScreen();
  const plan = DEFAULT_EXPERIMENT_PLAN;
  const total = plan.architectures.length * plan.seeds.length;

  const [current, setCurrent] = useState<{ architecture: string; seed: number; index: number }>();
  const [completed, setCompleted] = useState<RunResult[]>([]);

  const state = useTask(() =>
    new RunExperiments(services).execute(plan, {
      onRunStart: (architecture, seed, index) => setCurrent({ architecture, seed, index }),
      onRunComplete: (result) => setCompleted((runs) => [...runs, result]),
    }),
  );
  useFinish(state.status !== "running", state.status === "failed" ? state.error : undefined);

  if (state.status === "failed") return <ErrorMessage error={state.error} />;

  if (state.status === "running") {
    const lastRun = completed.at(-1);
    return (
      <Panel title="Running experiments">
        <Text color={theme.muted}>
          {plan.architectures.length} architectures × {plan.seeds.length} seeds, early stopping after{" "}
          {plan.training.earlyStoppingPatience} epochs without improvement.
        </Text>
        <Box marginTop={1} flexDirection="column">
          <ProgressBar value={completed.length} total={total} label="training runs" />
          <Spinner
            label={current ? `Training ${current.architecture}, seed ${current.seed}` : "Loading matches..."}
          />
          {lastRun ? (
            <Text color={theme.muted}>
              Last run: {lastRun.architecture}, seed {lastRun.seed} → {formatPercent(lastRun.validationAccuracy)} at
              epoch {lastRun.epoch}
            </Text>
          ) : null}
        </Box>
      </Panel>
    );
  }

  const report = state.result;
  const best = report.summaries.reduce((a, b) => (b.meanValidationAccuracy > a.meanValidationAccuracy ? b : a));
  const layersArgument = best.hiddenLayers.length === 0 ? "0" : best.hiddenLayers.join(",");

  return (
    <Box flexDirection="column">
      <Panel title="Data">
        <Field label="Training matches">{report.trainingSamples}</Field>
        <Field label="Validation matches">{report.validationSamples}</Field>
        <Field label="Draws left out">{report.drawsRemoved}</Field>
      </Panel>

      <Panel title={`Average over seeds ${plan.seeds.join(", ")} (validation set)`}>
        <Table columns={SUMMARY_COLUMNS} rows={report.summaries} highlight={(row) => row === best} />
        <Box marginTop={1} flexDirection="column">
          <Text color={theme.muted}>Always-home baseline: {formatPercent(report.baselineAccuracy)}</Text>
          <Text color={theme.muted}>
            Accuracy is read at the epoch with the lowest validation loss. Differences under 1 point are mostly noise.
          </Text>
        </Box>
      </Panel>

      <Panel title="Suggested next step" color={theme.success}>
        <Text>
          Best average: <Text bold>{best.architecture}</Text> ({formatPercent(best.meanValidationAccuracy)})
        </Text>
        <Text color={theme.accent}>
          npm run train -- --layers {layersArgument} --epochs {best.meanEpoch}
        </Text>
      </Panel>

      {interactive ? <KeyHints hints={["enter back to menu"]} /> : null}
    </Box>
  );
}
