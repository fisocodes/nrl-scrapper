import type { ModelFactory, NetworkArchitecture } from "./ModelFactory.js";
import type { TensorData } from "./TensorData.js";
import { tf } from "./tensorflow.js";

export interface TrainingOptions {
  /** Maximum number of passes over the training set. */
  readonly epochs: number;
  readonly batchSize: number;
  /**
   * Stop when the validation loss has not improved for this many epochs.
   * Only used when validation data is given.
   */
  readonly earlyStoppingPatience?: number;
}

/** Metrics after one epoch. The validation metrics exist only when validation data was given. */
export interface EpochMetrics {
  readonly epoch: number;
  readonly loss: number;
  readonly accuracy: number;
  readonly validationLoss?: number;
  readonly validationAccuracy?: number;
}

export interface Evaluation {
  readonly loss: number;
  readonly accuracy: number;
}

export interface TrainingResult {
  readonly model: tf.Sequential;
  readonly history: readonly EpochMetrics[];
}

/** Builds a network with the factory and trains it. */
export class Trainer {
  constructor(private readonly factory: ModelFactory) {}

  async train(
    architecture: NetworkArchitecture,
    options: TrainingOptions,
    train: TensorData,
    validation?: TensorData,
    onEpoch?: (metrics: EpochMetrics) => void,
  ): Promise<TrainingResult> {
    const model = this.factory.create(architecture);
    const history: EpochMetrics[] = [];

    const callbacks: tf.CustomCallback[] = [
      new tf.CustomCallback({
        onEpochEnd: async (epoch, logs = {}) => {
          const metrics: EpochMetrics = {
            epoch: epoch + 1,
            loss: logs.loss ?? Number.NaN,
            accuracy: logs.acc ?? Number.NaN,
            ...(validation ? { validationLoss: logs.val_loss, validationAccuracy: logs.val_acc } : {}),
          };
          history.push(metrics);
          onEpoch?.(metrics);
        },
      }),
    ];

    await model.fit(train.inputs, train.labels, {
      epochs: options.epochs,
      batchSize: options.batchSize,
      shuffle: true,
      verbose: 0,
      ...(validation ? { validationData: [validation.inputs, validation.labels] as [tf.Tensor, tf.Tensor] } : {}),
      callbacks:
        validation && options.earlyStoppingPatience
          ? [...callbacks, tf.callbacks.earlyStopping({ monitor: "val_loss", patience: options.earlyStoppingPatience })]
          : callbacks,
    });

    return { model, history };
  }

  evaluate(model: tf.LayersModel, data: TensorData): Evaluation {
    return tf.tidy(() => {
      const result = model.evaluate(data.inputs, data.labels, { batchSize: 256 });
      const [loss, accuracy] = (Array.isArray(result) ? result : [result]).map((t) => t.dataSync()[0]!);
      return { loss: loss!, accuracy: accuracy ?? Number.NaN };
    });
  }
}

/** The epoch with the lowest validation loss: a fairer choice than the epoch with the highest accuracy. */
export function bestEpoch(history: readonly EpochMetrics[]): EpochMetrics {
  const withValidation = history.filter((metrics) => metrics.validationLoss !== undefined);
  if (withValidation.length === 0) throw new Error("The training history has no validation metrics.");
  return withValidation.reduce((best, current) => (current.validationLoss! < best.validationLoss! ? current : best));
}
