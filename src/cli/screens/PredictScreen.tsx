import { useMemo, useState } from "react";
import { Box, Text } from "ink";
import { ClassifyMatch } from "../../app/use-cases/ClassifyMatch.js";
import { ErrorMessage, KeyHints } from "../components/Messages.js";
import { Field, Panel } from "../components/Panel.js";
import { ProgressBar } from "../components/ProgressBar.js";
import { TextPrompt } from "../components/TextPrompt.js";
import { Spinner } from "../components/Spinner.js";
import { useFinish, useScreen } from "../context.js";
import { useTask } from "../hooks/useTask.js";
import { formatPercent, theme } from "../theme.js";

export function PredictScreen({ matchId: initialMatchId }: { readonly matchId?: number }) {
  const { leave } = useScreen();
  const [matchId, setMatchId] = useState(initialMatchId);

  if (matchId === undefined) {
    return (
      <Panel title="Classify a match">
        <TextPrompt
          label="Match id"
          validate={(value) => (/^\d+$/.test(value) ? undefined : "Enter the numeric NRL.com match id, e.g. 20261110110.")}
          onSubmit={(value) => setMatchId(Number(value))}
          onCancel={() => leave()}
        />
      </Panel>
    );
  }

  return <Classification matchId={matchId} />;
}

function Classification({ matchId }: { readonly matchId: number }) {
  const { services, interactive } = useScreen();
  const useCase = useMemo(() => new ClassifyMatch(services), [services]);
  const state = useTask(() => useCase.execute(matchId));
  useFinish(state.status !== "running", state.status === "failed" ? state.error : undefined);

  if (state.status === "running") return <Spinner label={`Classifying match ${matchId}...`} />;
  if (state.status === "failed") {
    return (
      <Box flexDirection="column">
        <ErrorMessage error={state.error} />
        {interactive ? <KeyHints hints={["enter back to menu"]} /> : null}
      </Box>
    );
  }

  const { match, prediction } = state.result;
  const actualWinner = match.home.score > match.away.score ? "home" : "away";
  const correct = actualWinner === prediction.predictedWinner;
  const percent = Math.round(prediction.homeWinProbability * 100);

  return (
    <Box flexDirection="column">
      <Panel title={`Match ${match.matchId}`}>
        <Field label="Home win probability">
          <ProgressBar value={percent} total={100} width={25} showCount={false} /> {formatPercent(prediction.homeWinProbability)}
        </Field>
        <Field label="Classification">{prediction.predictedWinner === "home" ? "home team won" : "away team won"}</Field>
        <Field label="Actual score">
          {match.home.score} – {match.away.score} (home – away)
        </Field>
        <Box marginTop={1}>
          <Text bold color={correct ? theme.success : theme.danger}>
            {correct ? "✔ Correct" : "✖ Incorrect"}
          </Text>
        </Box>
      </Panel>
      <Text color={theme.muted}>
        A match from the training set was seen during training, so a correct answer there proves little.
      </Text>
      {interactive ? <KeyHints hints={["enter back to menu"]} /> : null}
    </Box>
  );
}
