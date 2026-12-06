import { render } from "ink";
import { ServiceContainer } from "../app/ServiceContainer.js";
import { App } from "./App.js";
import { CommandError, parseCommand, USAGE, type Command } from "./commands.js";

async function main(): Promise<void> {
  let command: Command;
  try {
    command = parseCommand(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof CommandError || error instanceof TypeError ? error.message : error);
    console.error(`\n${USAGE}`);
    process.exitCode = 1;
    return;
  }

  if (command.name === "help") {
    console.log(USAGE);
    return;
  }

  const services = new ServiceContainer();
  const app = render(<App services={services} command={command} />);

  try {
    await app.waitUntilExit();
  } catch {
    // The error is already shown on screen; only the exit code is left to set.
    process.exitCode = 1;
  } finally {
    await services.dispose();
  }
}

await main();
