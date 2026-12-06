import { Box, Text } from "ink";
import { GetStatus } from "../../app/use-cases/GetStatus.js";
import { describeLayers } from "../../network/ModelFactory.js";
import { ErrorMessage, KeyHints } from "../components/Messages.js";
import { Field, Panel } from "../components/Panel.js";
import { Spinner } from "../components/Spinner.js";
import { useFinish, useScreen } from "../context.js";
import { useTask } from "../hooks/useTask.js";
import { formatPercent, theme } from "../theme.js";

export function StatusScreen() {
  const { services, interactive } = useScreen();
  const state = useTask(() => new GetStatus(services).execute());
  useFinish(state.status !== "running", state.status === "failed" ? state.error : undefined);

  if (state.status === "running") return <Spinner label="Reading the database..." />;
  if (state.status === "failed") return <ErrorMessage error={state.error} />;

  const { database, model } = state.result;

  return (
    <Box flexDirection="column">
      <Panel title="Database">
        <Field label="Matches">{database.matches}</Field>
        <Field label="Teams">{database.teams}</Field>
      </Panel>

      <Panel title="Trained model" color={model ? theme.success : theme.warning}>
        {model ? (
          <>
            <Field label="Hidden layers">{describeLayers(model.hiddenLayers)}</Field>
            <Field label="Epochs">{model.epochs}</Field>
            <Field label="Trained at">{new Date(model.trainedAt).toLocaleString()}</Field>
            <Field label="Test accuracy">
              {formatPercent(model.test.accuracy)} on {model.test.samples} matches
            </Field>
            <Field label="Always-home baseline">{formatPercent(model.test.baselineAccuracy)}</Field>
          </>
        ) : (
          <Text color={theme.warning}>No model yet. Run the experiments, then train the final model.</Text>
        )}
      </Panel>

      {interactive ? <KeyHints hints={["enter back to menu"]} /> : null}
    </Box>
  );
}
