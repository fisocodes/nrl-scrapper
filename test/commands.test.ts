import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CommandError, parseCommand } from "../src/cli/commands.js";

describe("parseCommand", () => {
  it("opens the menu with no arguments", () => {
    assert.deepEqual(parseCommand([]), { name: "menu" });
  });

  it("reads a season range, or a single season", () => {
    assert.deepEqual(parseCommand(["scrape", "--from", "2015", "--to", "2026"]), {
      name: "scrape",
      range: { from: 2015, to: 2026 },
    });
    assert.deepEqual(parseCommand(["scrape", "--season", "2024"]), { name: "scrape", range: { from: 2024, to: 2024 } });
    assert.deepEqual(parseCommand(["scrape"]), { name: "scrape" });
  });

  it("reads the final model options", () => {
    assert.deepEqual(parseCommand(["train", "--layers", "8,4", "--epochs", "25"]), {
      name: "train",
      options: { hiddenLayers: [8, 4], epochs: 25, seed: 1 },
    });
    assert.deepEqual(parseCommand(["train", "--layers", "0"]), {
      name: "train",
      options: { hiddenLayers: [], epochs: 40, seed: 1 },
    });
  });

  it("reads the match id to classify", () => {
    assert.deepEqual(parseCommand(["predict", "20261110110"]), { name: "predict", matchId: 20261110110 });
  });

  it("rejects invalid input", () => {
    assert.throws(() => parseCommand(["fly"]), CommandError);
    assert.throws(() => parseCommand(["scrape", "--from", "2026", "--to", "2015"]), CommandError);
    assert.throws(() => parseCommand(["train", "--layers", "8,x"]), CommandError);
  });
});
