import { useState } from "react";
import { Box, Text } from "ink";
import { ScrapeSeasons } from "../../app/use-cases/ScrapeSeasons.js";
import type { MatchProgress } from "../../scraper/NrlScraper.js";
import { ErrorMessage, KeyHints, SuccessMessage } from "../components/Messages.js";
import { Field, Panel } from "../components/Panel.js";
import { ProgressBar } from "../components/ProgressBar.js";
import { PromptForm, validators } from "../components/PromptForm.js";
import { Spinner } from "../components/Spinner.js";
import { useFinish, useScreen } from "../context.js";
import { useTask } from "../hooks/useTask.js";
import { theme } from "../theme.js";

export interface SeasonRange {
  readonly from: number;
  readonly to: number;
}

const OUTCOME_SYMBOL = { saved: "✔", existing: "•", failed: "✖" } as const;
const OUTCOME_COLOR = { saved: theme.success, existing: theme.muted, failed: theme.danger } as const;

export function ScrapeScreen({ range: initialRange }: { readonly range?: SeasonRange }) {
  const { leave } = useScreen();
  const [range, setRange] = useState(initialRange);

  if (!range) {
    const currentYear = new Date().getFullYear();
    const season = validators.integer(1998, currentYear + 1);
    return (
      <Panel title="Scrape seasons">
        <PromptForm
          fields={[
            { name: "from", label: "First season", defaultValue: String(currentYear), validate: season },
            { name: "to", label: "Last season", defaultValue: String(currentYear), validate: season },
          ]}
          onSubmit={({ from, to }) => setRange({ from: Number(from), to: Number(to) })}
          onCancel={() => leave()}
        />
      </Panel>
    );
  }

  return <ScrapeProgress range={range} />;
}

function ScrapeProgress({ range }: { readonly range: SeasonRange }) {
  const { services, interactive } = useScreen();
  const [status, setStatus] = useState("Starting...");
  const [season, setSeason] = useState<{ season: number; total: number }>();
  const [last, setLast] = useState<MatchProgress>();
  const [recent, setRecent] = useState<MatchProgress[]>([]);
  const [counts, setCounts] = useState({ saved: 0, existing: 0, failed: 0 });

  const state = useTask(() =>
    new ScrapeSeasons(services).execute(range.from, range.to, {
      onStatus: setStatus,
      onSeasonFixtures: (current, total) => setSeason({ season: current, total }),
      onSeasonFailed: () => setCounts((current) => ({ ...current, failed: current.failed + 1 })),
      onMatch: (progress) => {
        setLast(progress);
        setRecent((items) => [...items.slice(-5), progress]);
        setCounts((current) => ({ ...current, [progress.outcome]: current[progress.outcome] + 1 }));
      },
    }),
  );
  useFinish(state.status !== "running", state.status === "failed" ? state.error : undefined);

  const title = range.from === range.to ? `Scraping season ${range.from}` : `Scraping seasons ${range.from}–${range.to}`;

  return (
    <Box flexDirection="column">
      <Panel title={title}>
        {state.status === "running" ? <Spinner label={last ? `Season ${last.season}: ${last.label}` : status} /> : null}
        {season ? (
          <Box marginTop={1}>
            <ProgressBar value={last?.season === season.season ? last.index : 0} total={season.total} label={`season ${season.season}`} />
          </Box>
        ) : null}
        <Box marginTop={1} flexDirection="column">
          <Field label="New matches saved">{counts.saved}</Field>
          <Field label="Already stored">{counts.existing}</Field>
          <Field label="Failed">{counts.failed}</Field>
        </Box>
      </Panel>

      {recent.length > 0 ? (
        <Panel title="Recent matches">
          {recent.map((item, index) => (
            <Text key={`${item.season}-${item.index}-${index}`} color={OUTCOME_COLOR[item.outcome]}>
              {OUTCOME_SYMBOL[item.outcome]} {item.season} {item.label}
              {item.error ? <Text color={theme.muted}> — {item.error}</Text> : null}
            </Text>
          ))}
        </Panel>
      ) : null}

      {state.status === "failed" ? <ErrorMessage error={state.error} /> : null}
      {state.status === "done" ? (
        <Box flexDirection="column">
          <SuccessMessage>
            {`Finished: ${state.result.saved} new, ${state.result.existing} already stored, ${state.result.failures.length} failed.`}
          </SuccessMessage>
          {state.result.failures.slice(0, 10).map((failure) => (
            <Text key={`${failure.season}-${failure.label}`} color={theme.danger}>
              {"  "}✖ {failure.season} {failure.label}: {failure.reason}
            </Text>
          ))}
        </Box>
      ) : null}
      {interactive && state.status !== "running" ? <KeyHints hints={["enter back to menu"]} /> : null}
    </Box>
  );
}
