import { useCallback, useMemo, useState } from "react";
import { Box, useApp } from "ink";
import type { ServiceContainer } from "../app/ServiceContainer.js";
import type { Command } from "./commands.js";
import { Header } from "./components/Header.js";
import { Menu, type MenuItem } from "./components/Menu.js";
import { KeyHints } from "./components/Messages.js";
import { ScreenProvider, type ScreenContextValue } from "./context.js";
import { CompareScreen } from "./screens/CompareScreen.js";
import { ExperimentScreen } from "./screens/ExperimentScreen.js";
import { PredictScreen } from "./screens/PredictScreen.js";
import { ScrapeScreen } from "./screens/ScrapeScreen.js";
import { StatusScreen } from "./screens/StatusScreen.js";
import { TrainScreen } from "./screens/TrainScreen.js";

type ScreenCommand = Exclude<Command, { name: "menu" } | { name: "help" }>;
type MenuChoice = ScreenCommand["name"] | "exit";

const MENU_ITEMS: readonly MenuItem<MenuChoice>[] = [
  { label: "Status", description: "Matches stored and the saved model", value: "status" },
  { label: "Scrape seasons", description: "Download match statistics from NRL.com", value: "scrape" },
  { label: "Run experiments", description: "Compare architectures on the validation set", value: "experiment" },
  { label: "Train final model", description: "Train, test once and save the network", value: "train" },
  { label: "Classify a match", description: "Use the saved network on a stored match", value: "predict" },
  { label: "Compare classifiers", description: "Network vs decision tree vs k-NN on the test set", value: "compare" },
  { label: "Exit", description: "", value: "exit" },
];

const SUBTITLES: Record<ScreenCommand["name"], string> = {
  status: "Status",
  scrape: "Scrape seasons",
  experiment: "Run experiments",
  train: "Train final model",
  predict: "Classify a match",
  compare: "Compare classifiers",
};

interface AppProps {
  readonly services: ServiceContainer;
  readonly command: Exclude<Command, { name: "help" }>;
}

/**
 * Root component. With no command it shows the menu and returns to it after each screen;
 * with a command it shows that screen only and exits when it finishes.
 */
export function App({ services, command }: AppProps) {
  const { exit } = useApp();
  const interactive = command.name === "menu";
  const [screen, setScreen] = useState<ScreenCommand | undefined>(interactive ? undefined : (command as ScreenCommand));
  // Keeps the last menu choice highlighted when the user comes back to the menu.
  const [menuIndex, setMenuIndex] = useState(0);

  const leave = useCallback(
    (error?: unknown) => {
      if (interactive) setScreen(undefined);
      else exit(error instanceof Error ? error : undefined);
    },
    [interactive, exit],
  );

  const context = useMemo<ScreenContextValue>(() => ({ services, interactive, leave }), [services, interactive, leave]);

  if (!screen) {
    return (
      <Box flexDirection="column">
        <Header />
        <Menu
          items={MENU_ITEMS}
          initialIndex={menuIndex}
          onSelect={(choice) => {
            if (choice === "exit") return exit();
            setMenuIndex(MENU_ITEMS.findIndex((item) => item.value === choice));
            setScreen({ name: choice } as ScreenCommand);
          }}
        />
        <KeyHints hints={["↑↓ move", "enter select", "ctrl+c quit"]} />
      </Box>
    );
  }

  return (
    <ScreenProvider value={context}>
      <Box flexDirection="column">
        <Header subtitle={SUBTITLES[screen.name]} />
        {renderScreen(screen)}
      </Box>
    </ScreenProvider>
  );
}

function renderScreen(screen: ScreenCommand) {
  switch (screen.name) {
    case "status":
      return <StatusScreen />;
    case "scrape":
      return <ScrapeScreen {...(screen.range ? { range: screen.range } : {})} />;
    case "experiment":
      return <ExperimentScreen />;
    case "train":
      return <TrainScreen {...(screen.options ? { options: screen.options } : {})} />;
    case "predict":
      return <PredictScreen {...(screen.matchId !== undefined ? { matchId: screen.matchId } : {})} />;
    case "compare":
      return <CompareScreen />;
  }
}
