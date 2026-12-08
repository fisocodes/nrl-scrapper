import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluate } from "../src/classifiers/metrics.js";

describe("evaluate", () => {
  it("computes accuracy, the confusion matrix, precision and recall", () => {
    const metrics = evaluate([1, 1, 1, 0, 0], [1, 1, 0, 0, 1]);
    assert.equal(metrics.accuracy, 3 / 5);
    assert.deepEqual(metrics.confusion, { truePositives: 2, falsePositives: 1, trueNegatives: 1, falseNegatives: 1 });
    assert.deepEqual(metrics.homeWin, { precision: 2 / 3, recall: 2 / 3 });
    assert.deepEqual(metrics.awayWin, { precision: 1 / 2, recall: 1 / 2 });
  });
});
