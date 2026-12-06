import { useState } from "react";
import { Box, Text } from "ink";
import { TrainFinalModel, type FinalModelOptions } from "../../app/use-cases/TrainFinalModel.js";
import { DEFAULT_FINAL_MODEL } from "../../network/defaults.js";
import { describeLayers } from "../../network/ModelFactory.js";
import type { EpochMetrics } from "../../network/Trainer.js";
import { ErrorMessage, KeyHints, SuccessMessage } from "../components/Messages.js";
import { Field, Panel } from "../components/Panel.js";
import { ProgressBar } from "../components/ProgressBar.js";
import { parseLayers, PromptForm, validators } from "../components/PromptForm.js";
import { Spinner } from "../components/Spinner.js";
import { useFinish, useScreen } from "../context.js";
import { useTask } from "../hooks/useTask.js";
import { formatPercent, theme } from "../theme.js";

export type TrainOptions = Pick<FinalModelOptions, "hiddenLayers" | "epochs" | "seed">;

export function TrainScreen({ options: initialOptions }: { readonly options?: TrainOptions }) {
  const { leave } = useScreen();
  const [options, setOptions] = useState(initialOptions);

  if (!options) {
    return (
      <Panel title="Train the final model">
        <Text color={theme.muted}>Use the architecture and epoch count chosen in the experiments.</Text>
        <Box marginTop={1}>
          <PromptForm
            fields={[
              {
                name: "layers",
                label: "Hidden layers",
                defaultValue: DEFAULT_FINAL_MODEL.hiddenLayers.join(","),
                validate: validators.layers,
              },
              { name: "epochs", label: "Epochs", defaultValue: String(DEFAULT_FINAL_MODEL.epochs), validate: validators.integer(1, 1000) },
              { name: "seed", label: "Seed", defaultValue: String(DEFAULT_FINAL_MODEL.seed), validate: validators.integer(0) },
            ]}
            onSubmit={(values) =>
              setOptions({
                hiddenLayers: parseLayers(values.layers)!,
                epochs: Number(values.epochs),
                seed: Number(values.seed),
              })
            }
            onCancel={() => leave()}
          />
        </Box>
      </Panel>
    );
  }

  return <Training options={options} />;
}

function Training({ options }: { readonly options: TrainOptions }) {
  const { services, interactive } = useScreen();
  const [epoch, setEpoch] = useState<EpochMetrics>();

  const state = useTask(() =>
    new TrainFinalModel(services).execute({ ...options, batchSize: DEFAULT_FINAL_MODEL.batchSize }, setEpoch),
  );
  useFinish(state.status !== "running", state.status === "failed" ? state.error : undefined);

  return (
    <Box flexDirection="column">
      <Panel title={`Training ${describeLayers(options.hiddenLayers)} for ${options.epochs} epochs (seed ${options.seed})`}>
        <ProgressBar value={epoch?.epoch ?? 0} total={options.epochs} label="epochs" />
        {epoch ? (
          <Text color={theme.muted}>
            loss {epoch.loss.toFixed(4)} · accuracy {formatPercent(epoch.accuracy)} (training set)
          </Text>
        ) : null}
        {state.status === "running" ? (
          <Box marginTop={1}>
            <Spinner label={epoch ? "Training..." : "Loading matches..."} />
          </Box>
        ) : null}
      </Panel>

      {state.status === "failed" ? <ErrorMessage error={state.error} /> : null}

      {state.status === "done" ? (
        <Panel title="Test set (used once)" color={theme.success}>
          <Field label="Matches">{state.result.test.samples}</Field>
          <Field label="Loss">{state.result.test.loss.toFixed(4)}</Field>
          <Field label="Accuracy">
            <Text bold color={theme.success}>
              {formatPercent(state.result.test.accuracy)}
            </Text>
          </Field>
          <Field label="Always-home baseline">{formatPercent(state.result.test.baselineAccuracy)}</Field>
          <Box marginTop={1}>
            <SuccessMessage>{`Model saved to ${services.modelStore.directory}`}</SuccessMessage>
          </Box>
        </Panel>
      ) : null}

      {interactive && state.status !== "running" ? <KeyHints hints={["enter back to menu"]} /> : null}
    </Box>
  );
}
