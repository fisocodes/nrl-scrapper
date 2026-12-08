import { Box, Text } from "ink";
import { CompareClassifiers } from "../../app/use-cases/CompareClassifiers.js";
import type { ClassifierResult, TuningResult } from "../../classifiers/ClassifierComparison.js";
import { ErrorMessage, KeyHints } from "../components/Messages.js";
import { Field, Panel } from "../components/Panel.js";
import { Spinner } from "../components/Spinner.js";
import { Table, type Column } from "../components/Table.js";
import { useFinish, useScreen } from "../context.js";
import { useTask } from "../hooks/useTask.js";
import { formatPercent, theme } from "../theme.js";

const RESULT_COLUMNS: readonly Column<ClassifierResult>[] = [
  { header: "Classifier", value: (row) => row.name },
  { header: "Settings", value: (row) => row.settings },
  { header: "Accuracy", value: (row) => formatPercent(row.test.accuracy), align: "right" },
  { header: "Home P", value: (row) => formatPercent(row.test.homeWin.precision), align: "right" },
  { header: "Home R", value: (row) => formatPercent(row.test.homeWin.recall), align: "right" },
  { header: "Away P", value: (row) => formatPercent(row.test.awayWin.precision), align: "right" },
  { header: "Away R", value: (row) => formatPercent(row.test.awayWin.recall), align: "right" },
];

const CONFUSION_COLUMNS: readonly Column<ClassifierResult>[] = [
  { header: "Classifier", value: (row) => row.name },
  { header: "Home→home", value: (row) => String(row.test.confusion.truePositives), align: "right" },
  { header: "Home→away", value: (row) => String(row.test.confusion.falseNegatives), align: "right" },
  { header: "Away→away", value: (row) => String(row.test.confusion.trueNegatives), align: "right" },
  { header: "Away→home", value: (row) => String(row.test.confusion.falsePositives), align: "right" },
];

/** One line per tuned value, e.g. "k = 15  86.3 %". */
function TuningLine({ label, tuning, chosen }: { label: string; tuning: readonly TuningResult[]; chosen: number }) {
  return (
    <Box flexDirection="column">
      {tuning.map((row) => (
        <Text key={row.value} color={row.value === chosen ? theme.success : undefined}>
          {`${label} ${String(row.value).padStart(2)}   ${formatPercent(row.validationAccuracy).padStart(7)}`}
          {row.value === chosen ? "  ← chosen" : ""}
        </Text>
      ))}
    </Box>
  );
}

export function CompareScreen() {
  const { services, interactive } = useScreen();
  const state = useTask(() => new CompareClassifiers(services).execute());
  useFinish(state.status !== "running", state.status === "failed" ? state.error : undefined);

  if (state.status === "failed") return <ErrorMessage error={state.error} />;
  if (state.status === "running") return <Spinner label="Tuning the tree and k-NN, then testing all three models..." />;

  const report = state.result;
  const best = report.results.reduce((a, b) => (b.test.accuracy > a.test.accuracy ? b : a));

  return (
    <Box flexDirection="column">
      <Panel title="Data">
        <Field label="Training matches">{report.trainingSamples}</Field>
        <Field label="Validation matches">{report.validationSamples}</Field>
        <Field label="Test matches">{report.testSamples}</Field>
      </Panel>

      <Box>
        <Panel title="Decision tree: depth (validation)">
          <TuningLine label="depth" tuning={report.tree.tuning} chosen={report.tree.maxDepth} />
        </Panel>
        <Panel title="k-NN: neighbours (validation)">
          <TuningLine label="k =" tuning={report.neighbours.tuning} chosen={report.neighbours.k} />
        </Panel>
      </Box>

      <Panel title={`Decision tree rules (first 3 levels of ${report.tree.leaves} leaves; values are home − away)`}>
        {report.tree.rules.map((line, i) => (
          <Text key={i}>{line}</Text>
        ))}
      </Panel>

      <Panel title="Test set results" color={theme.success}>
        <Table columns={RESULT_COLUMNS} rows={report.results} highlight={(row) => row === best} />
        <Box marginTop={1} flexDirection="column">
          <Text color={theme.muted}>P = precision, R = recall (sensitivity).</Text>
          <Text color={theme.muted}>Always-home baseline: {formatPercent(report.baseline.test)}</Text>
        </Box>
      </Panel>

      <Panel title="Confusion matrices (true → predicted)">
        <Table columns={CONFUSION_COLUMNS} rows={report.results} />
      </Panel>

      {interactive ? <KeyHints hints={["enter back to menu"]} /> : null}
    </Box>
  );
}
