import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DecisionTree } from "../src/classifiers/DecisionTree.js";
import { KNearestNeighbors } from "../src/classifiers/KNearestNeighbors.js";
import { evaluate } from "../src/classifiers/metrics.js";
import type { Label } from "../src/network/Sample.js";

// Home wins whenever the first input is positive; the second input is noise.
const inputs = Array.from({ length: 40 }, (_, i) => [i - 19.5, (i * 7) % 5]);
const labels: Label[] = inputs.map(([x]) => (x! > 0 ? 1 : 0));

describe("DecisionTree", () => {
  it("finds the cut point on the informative input", () => {
    const tree = new DecisionTree({ maxDepth: 3, minSamplesLeaf: 1 }).fit(inputs, labels);
    assert.deepEqual(tree.predictAll(inputs), labels);
    assert.equal(tree.leaves, 2);
    assert.deepEqual(tree.describe(["lineBreaks", "noise"]), [
      "lineBreaks ≤ 0",
      "│  → away win (20/20)",
      "lineBreaks > 0",
      "│  → home win (20/20)",
    ]);
  });

  it("with depth 0 always answers the majority class", () => {
    const tree = new DecisionTree({ maxDepth: 0, minSamplesLeaf: 1 }).fit(inputs, [...labels.slice(0, 39), 1]);
    assert.ok(tree.predictAll(inputs).every((label) => label === 1));
  });
});

describe("KNearestNeighbors", () => {
  it("takes the majority result of the nearest matches", () => {
    const knn = new KNearestNeighbors(3).fit(inputs, labels);
    assert.equal(knn.predict([10, 0]), 1);
    assert.equal(knn.predict([-10, 0]), 0);
    assert.equal(knn.homeWinShare([-10, 0]), 0);
  });

  it("rejects an invalid k", () => {
    assert.throws(() => new KNearestNeighbors(0));
    assert.throws(() => new KNearestNeighbors(5).fit([[1]], [1]));
  });
});

describe("evaluate", () => {
  it("computes accuracy, the confusion matrix, precision and recall", () => {
    const metrics = evaluate([1, 1, 1, 0, 0], [1, 1, 0, 0, 1]);
    assert.equal(metrics.accuracy, 3 / 5);
    assert.deepEqual(metrics.confusion, { truePositives: 2, falsePositives: 1, trueNegatives: 1, falseNegatives: 1 });
    assert.deepEqual(metrics.homeWin, { precision: 2 / 3, recall: 2 / 3 });
    assert.deepEqual(metrics.awayWin, { precision: 1 / 2, recall: 1 / 2 });
  });
});
