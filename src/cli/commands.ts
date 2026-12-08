import { parseArgs } from "node:util";
import { DEFAULT_FINAL_MODEL } from "../network/defaults.js";
import { parseLayers } from "./components/PromptForm.js";
import type { SeasonRange } from "./screens/ScrapeScreen.js";
import type { TrainOptions } from "./screens/TrainScreen.js";

/** A command given on the command line. Options left out are asked for interactively. */
export type Command =
  | { readonly name: "menu" }
  | { readonly name: "status" }
  | { readonly name: "scrape"; readonly range?: SeasonRange }
  | { readonly name: "experiment" }
  | { readonly name: "train"; readonly options?: TrainOptions }
  | { readonly name: "predict"; readonly matchId?: number }
  | { readonly name: "compare" }
  | { readonly name: "help" };

export const USAGE = `Usage: npm start -- [command] [options]

Commands:
  (none)                         Open the interactive menu
  status                         Show what the database and the saved model contain
  scrape --from 2015 --to 2026   Download and store finished matches (or --season 2026)
  experiment                     Compare architectures on the validation set
  train --layers 8 --epochs 30   Train the final model, test it once and save it
                                 (--layers 8,4 for two hidden layers, 0 for none; --seed 1)
  predict <matchId>              Classify a stored match with the saved model
  compare                        Compare the saved network with a decision tree and k-NN
  help                           Show this message`;

export class CommandError extends Error {
  override name = "CommandError";
}

function toInteger(value: string | undefined, option: string): number | undefined {
  if (value === undefined) return undefined;
  const number = Number(value);
  if (!Number.isInteger(number)) throw new CommandError(`${option} must be a whole number.`);
  return number;
}

/** Reads `process.argv`-style arguments into a `Command`. */
export function parseCommand(argv: readonly string[]): Command {
  const { positionals, values } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    options: {
      season: { type: "string" },
      from: { type: "string" },
      to: { type: "string" },
      layers: { type: "string" },
      epochs: { type: "string" },
      seed: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });

  if (values.help) return { name: "help" };
  const [name, argument] = positionals;

  switch (name) {
    case undefined:
    case "menu":
      return { name: "menu" };
    case "status":
    case "experiment":
    case "compare":
    case "help":
      return { name };
    case "scrape": {
      const season = toInteger(values.season, "--season");
      const from = toInteger(values.from, "--from") ?? season;
      const to = toInteger(values.to, "--to") ?? season ?? from;
      if (from === undefined || to === undefined) return { name };
      if (to < from) throw new CommandError("--to must not be earlier than --from.");
      return { name, range: { from, to } };
    }
    case "train": {
      if (values.layers === undefined && values.epochs === undefined && values.seed === undefined) return { name };
      const hiddenLayers = values.layers === undefined ? [...DEFAULT_FINAL_MODEL.hiddenLayers] : parseLayers(values.layers);
      if (!hiddenLayers) throw new CommandError('--layers must look like "8" or "8,4" (or "0" for none).');
      const epochs = toInteger(values.epochs, "--epochs") ?? DEFAULT_FINAL_MODEL.epochs;
      if (epochs < 1) throw new CommandError("--epochs must be at least 1.");
      const seed = toInteger(values.seed, "--seed") ?? DEFAULT_FINAL_MODEL.seed;
      return { name, options: { hiddenLayers, epochs, seed } };
    }
    case "predict": {
      const matchId = toInteger(argument, "The match id");
      return matchId === undefined ? { name } : { name, matchId };
    }
    default:
      throw new CommandError(`Unknown command "${name}".`);
  }
}
