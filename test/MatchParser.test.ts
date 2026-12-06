import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { MatchParseError, MatchParser } from "../src/scraper/MatchParser.js";
import type { MatchCentrePage } from "../src/scraper/types.js";

interface EditablePage {
  match: { matchState: string; stats: { groups: { stats: { title: string }[] }[] } };
}

const raw = readFileSync(new URL("../samples/match-centre.json", import.meta.url), "utf8");
/** A fresh copy of the sample page that a test may modify. */
const loadSample = () => JSON.parse(raw) as EditablePage;
const sample = loadSample() as unknown as MatchCentrePage;

describe("MatchParser", () => {
  const parser = new MatchParser();

  it("reads the ids, scores and statistics of both teams", () => {
    const match = parser.parse(sample);

    assert.equal(match.matchId, 20261110110);
    assert.deepEqual([match.home.teamId, match.home.score], [500003, 28]);
    assert.deepEqual([match.away.teamId, match.away.score], [500012, 18]);
    assert.equal(match.home.statistics.allRunMetres, 1745);
    assert.equal(match.away.statistics.allRunMetres, 1855);
    assert.equal(match.home.statistics.lineBreaks, 5);
    assert.equal(match.home.statistics.effectiveTackle, 88.4);
  });

  it("finds statistics by title even when their order changes", () => {
    const reordered = loadSample();
    for (const group of reordered.match.stats.groups) group.stats.reverse();
    reordered.match.stats.groups.reverse();

    assert.deepEqual(parser.parse(reordered as unknown as MatchCentrePage), parser.parse(sample));
  });

  it("rejects matches that have not finished", () => {
    const live = loadSample();
    live.match.matchState = "Live";
    assert.throws(() => parser.parse(live as unknown as MatchCentrePage), MatchParseError);
  });

  it("rejects matches with a missing statistic", () => {
    const incomplete = loadSample();
    for (const group of incomplete.match.stats.groups) {
      group.stats = group.stats.filter((stat) => stat.title !== "Offloads");
    }
    assert.throws(() => parser.parse(incomplete as unknown as MatchCentrePage), /Offloads/);
  });
});
