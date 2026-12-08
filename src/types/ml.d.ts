// ml-cart and ml-knn ship without TypeScript types; these cover the parts used here.

declare module "ml-cart" {
  export class DecisionTreeClassifier {
    constructor(options?: { maxDepth?: number; minNumSamples?: number });
    train(inputs: number[][], labels: number[]): void;
    predict(inputs: number[][]): number[];
  }
}

declare module "ml-knn" {
  export default class KNN {
    constructor(inputs: number[][], labels: number[], options?: { k?: number });
    predict(inputs: number[][]): number[];
  }
}
