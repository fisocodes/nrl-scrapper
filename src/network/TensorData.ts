import type { Dataset } from "./Dataset.js";
import type { StandardScaler } from "./StandardScaler.js";
import { tf } from "./tensorflow.js";

/** A dataset turned into normalized tensors, ready for TensorFlow.js. */
export class TensorData {
  private constructor(
    readonly inputs: tf.Tensor2D,
    readonly labels: tf.Tensor2D,
  ) {}

  static from(dataset: Dataset, scaler: StandardScaler): TensorData {
    return new TensorData(tf.tensor2d(scaler.transform(dataset.features())), tf.tensor2d(dataset.labels()));
  }

  /** Tensors are not garbage collected; release them when they are no longer needed. */
  dispose(): void {
    this.inputs.dispose();
    this.labels.dispose();
  }
}
