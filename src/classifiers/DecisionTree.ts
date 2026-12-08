import type { Label } from "../network/Sample.js";

export interface DecisionTreeOptions {
  /** Most questions asked from the root to a leaf. */
  readonly maxDepth: number;
  /** A split is only made if each side keeps at least this many matches. */
  readonly minSamplesLeaf: number;
}

type TreeNode =
  | { readonly kind: "leaf"; readonly label: Label; readonly samples: number; readonly homeWins: number }
  | {
      readonly kind: "split";
      readonly feature: number;
      readonly threshold: number;
      readonly samples: number;
      /** Matches with value ≤ threshold. */
      readonly left: TreeNode;
      readonly right: TreeNode;
    };

/**
 * Decision tree (CART with the Gini index). Each node asks one question of the form
 * "is statistic X ≤ value?" and sends the match left or right until it reaches a leaf,
 * which gives the majority result of the training matches that ended there.
 *
 * At every node the question chosen is the one that leaves the two sides as pure
 * as possible (lowest weighted Gini index). Trees do not need standardized inputs,
 * so the rules can be read in the original units.
 */
export class DecisionTree {
  private root?: TreeNode;

  constructor(readonly options: DecisionTreeOptions) {
    if (options.maxDepth < 0 || options.minSamplesLeaf < 1) throw new Error("Invalid decision tree options.");
  }

  fit(inputs: readonly (readonly number[])[], labels: readonly Label[]): this {
    if (inputs.length === 0 || inputs.length !== labels.length) {
      throw new Error("Need the same, non-zero number of inputs and labels.");
    }
    const indices = inputs.map((_, i) => i);
    this.root = this.grow(inputs, labels, indices, 0);
    return this;
  }

  predict(row: readonly number[]): Label {
    let node = this.trained();
    while (node.kind === "split") {
      node = row[node.feature]! <= node.threshold ? node.left : node.right;
    }
    return node.label;
  }

  predictAll(rows: readonly (readonly number[])[]): Label[] {
    return rows.map((row) => this.predict(row));
  }

  /** Number of leaves, i.e. of distinct rules. */
  get leaves(): number {
    const count = (node: TreeNode): number => (node.kind === "leaf" ? 1 : count(node.left) + count(node.right));
    return count(this.trained());
  }

  /**
   * The tree as indented text rules, for example
   * `lineBreaks ≤ 0.5` → `homeWin (120/130)`. Deeper levels than `maxLevels` are summarized.
   */
  describe(featureNames: readonly string[], maxLevels = Number.POSITIVE_INFINITY): string[] {
    const lines: string[] = [];
    const leafText = (node: Extract<TreeNode, { kind: "leaf" }>) => {
      const correct = node.label === 1 ? node.homeWins : node.samples - node.homeWins;
      return `→ ${node.label === 1 ? "home win" : "away win"} (${correct}/${node.samples})`;
    };

    const walk = (node: TreeNode, level: number) => {
      const indent = "│  ".repeat(level);
      if (node.kind === "leaf") return void lines.push(`${indent}${leafText(node)}`);
      if (level >= maxLevels) return void lines.push(`${indent}… (${node.samples} matches, more rules)`);

      const name = featureNames[node.feature] ?? `x${node.feature}`;
      const threshold = round(node.threshold);
      lines.push(`${indent}${name} ≤ ${threshold}`);
      walk(node.left, level + 1);
      lines.push(`${indent}${name} > ${threshold}`);
      walk(node.right, level + 1);
    };

    walk(this.trained(), 0);
    return lines;
  }

  private trained(): TreeNode {
    if (!this.root) throw new Error("The tree has not been trained.");
    return this.root;
  }

  private grow(
    inputs: readonly (readonly number[])[],
    labels: readonly Label[],
    indices: readonly number[],
    depth: number,
  ): TreeNode {
    const homeWins = indices.filter((i) => labels[i] === 1).length;
    const leaf: TreeNode = {
      kind: "leaf",
      label: homeWins * 2 >= indices.length ? 1 : 0,
      samples: indices.length,
      homeWins,
    };

    const pure = homeWins === 0 || homeWins === indices.length;
    if (pure || depth >= this.options.maxDepth || indices.length < 2 * this.options.minSamplesLeaf) return leaf;

    const split = this.bestSplit(inputs, labels, indices);
    if (!split) return leaf;

    const left = indices.filter((i) => inputs[i]![split.feature]! <= split.threshold);
    const right = indices.filter((i) => inputs[i]![split.feature]! > split.threshold);

    return {
      kind: "split",
      feature: split.feature,
      threshold: split.threshold,
      samples: indices.length,
      left: this.grow(inputs, labels, left, depth + 1),
      right: this.grow(inputs, labels, right, depth + 1),
    };
  }

  /** Tries every statistic and every cut point between two consecutive values. */
  private bestSplit(
    inputs: readonly (readonly number[])[],
    labels: readonly Label[],
    indices: readonly number[],
  ): { feature: number; threshold: number } | undefined {
    const total = indices.length;
    const totalHome = indices.filter((i) => labels[i] === 1).length;
    const { minSamplesLeaf } = this.options;

    let best: { feature: number; threshold: number; impurity: number } | undefined;
    const features = inputs[0]!.length;

    for (let feature = 0; feature < features; feature++) {
      const sorted = [...indices].sort((a, b) => inputs[a]![feature]! - inputs[b]![feature]!);
      let leftHome = 0;

      for (let position = 1; position < total; position++) {
        if (labels[sorted[position - 1]!] === 1) leftHome++;
        const previous = inputs[sorted[position - 1]!]![feature]!;
        const current = inputs[sorted[position]!]![feature]!;
        if (previous === current) continue;
        if (position < minSamplesLeaf || total - position < minSamplesLeaf) continue;

        const leftSize = position;
        const rightSize = total - position;
        const impurity =
          (leftSize * gini(leftHome, leftSize) + rightSize * gini(totalHome - leftHome, rightSize)) / total;

        if (!best || impurity < best.impurity) {
          best = { feature, threshold: (previous + current) / 2, impurity };
        }
      }
    }

    // Only split if it makes the groups purer than they already are.
    if (!best || best.impurity >= gini(totalHome, total)) return undefined;
    return { feature: best.feature, threshold: best.threshold };
  }
}

/** Gini index of a group: 0 when every match has the same result, 0.5 when it is half and half. */
function gini(homeWins: number, size: number): number {
  if (size === 0) return 0;
  const p = homeWins / size;
  return 1 - p * p - (1 - p) * (1 - p);
}

function round(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "");
}
