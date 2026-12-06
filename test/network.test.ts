import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { STATISTIC_KEYS, type MatchRecord, type TeamStatistics } from "../src/domain/match.js";
import { Dataset } from "../src/network/Dataset.js";
import { toSample } from "../src/network/Sample.js";
import { StandardScaler } from "../src/network/StandardScaler.js";

function statistics(value: number): TeamStatistics {
  return Object.fromEntries(STATISTIC_KEYS.map((key) => [key, value])) as TeamStatistics;
}

function match(matchId: number, homeScore: number, awayScore: number): MatchRecord {
  return {
    matchId,
    home: { teamId: 1, score: homeScore, statistics: statistics(10) },
    away: { teamId: 2, score: awayScore, statistics: statistics(4) },
  };
}

describe("toSample", () => {
  it("uses home minus away and labels home wins with 1", () => {
    const sample = toSample(match(1, 20, 10));
    assert.deepEqual(sample?.features, STATISTIC_KEYS.map(() => 6));
    assert.equal(sample?.label, 1);
    assert.equal(toSample(match(2, 10, 20))?.label, 0);
  });

  it("leaves out draws", () => {
    assert.equal(toSample(match(3, 12, 12)), undefined);
  });
});

describe("Dataset", () => {
  const matches = Array.from({ length: 100 }, (_, i) => match(i, i % 3 === 0 ? 10 : 20, 15));

  it("removes draws and counts them", () => {
    const { dataset, drawsRemoved } = Dataset.fromMatches([...matches, match(500, 8, 8)]);
    assert.equal(dataset.size, 100);
    assert.equal(drawsRemoved, 1);
  });

  it("splits 70/15/15 without losing or repeating samples", () => {
    const { dataset } = Dataset.fromMatches(matches);
    const { train, validation, test } = dataset.split({ train: 0.7, validation: 0.15 }, "seed");

    assert.deepEqual([train.size, validation.size, test.size], [70, 15, 15]);
    const ids = [train, validation, test].flatMap((set) => set.samples.map((sample) => sample.matchId));
    assert.equal(new Set(ids).size, 100);
  });

  it("gives the same split for the same seed and a different one for another seed", () => {
    const { dataset } = Dataset.fromMatches(matches);
    const ids = (seed: string) =>
      dataset.split({ train: 0.7, validation: 0.15 }, seed).test.samples.map((sample) => sample.matchId);

    assert.deepEqual(ids("nrl"), ids("nrl"));
    assert.notDeepEqual(ids("nrl"), ids("other"));
  });
});

describe("StandardScaler", () => {
  it("gives each column mean 0 and standard deviation 1", () => {
    const scaler = StandardScaler.fit([
      [1, 100],
      [2, 200],
      [3, 300],
    ]);
    const scaled = scaler.transform([
      [1, 100],
      [2, 200],
      [3, 300],
    ]);
    const column = scaled.map((row) => row[1]!);

    assert.ok(Math.abs(column.reduce((a, b) => a + b, 0)) < 1e-9);
    assert.ok(Math.abs(Math.sqrt(column.reduce((a, b) => a + b * b, 0) / 3) - 1) < 1e-9);
  });

  it("survives a round trip through JSON", () => {
    const scaler = StandardScaler.fit([
      [1, 5],
      [3, 5],
    ]);
    const restored = StandardScaler.fromJSON(JSON.parse(JSON.stringify(scaler.toJSON())));
    assert.deepEqual(restored.transformRow([2, 5]), scaler.transformRow([2, 5]));
  });
});
