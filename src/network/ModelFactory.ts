import { tf } from "./tensorflow.js";

/** Everything needed to build the same network again. */
export interface NetworkArchitecture {
  /** Neurons per hidden layer; `[]` means no hidden layer, `[8, 4]` two hidden layers. */
  readonly hiddenLayers: readonly number[];
  readonly learningRate: number;
  /** Seed for the initial weights, so the same architecture always starts from the same point. */
  readonly seed: number;
}

/** Readable name of an architecture, e.g. "0 hidden", "8" or "8-4". */
export function describeLayers(hiddenLayers: readonly number[]): string {
  return hiddenLayers.length === 0 ? "0 hidden" : hiddenLayers.join("-");
}

/**
 * Factory for the classifier network: dense hidden layers with ReLU and
 * one sigmoid output neuron that gives the probability of a home win.
 */
export class ModelFactory {
  constructor(private readonly inputSize: number) {}

  create(architecture: NetworkArchitecture): tf.Sequential {
    const { hiddenLayers, learningRate, seed } = architecture;
    const model = tf.sequential();

    hiddenLayers.forEach((units, index) => {
      model.add(
        tf.layers.dense({
          ...(index === 0 ? { inputShape: [this.inputSize] } : {}),
          units,
          activation: "relu",
          kernelInitializer: tf.initializers.heUniform({ seed: seed + index }),
        }),
      );
    });

    model.add(
      tf.layers.dense({
        ...(hiddenLayers.length === 0 ? { inputShape: [this.inputSize] } : {}),
        units: 1,
        activation: "sigmoid",
        kernelInitializer: tf.initializers.glorotUniform({ seed: seed + hiddenLayers.length }),
      }),
    );

    model.compile({
      optimizer: tf.train.adam(learningRate),
      loss: "binaryCrossentropy",
      metrics: ["accuracy"],
    });

    return model;
  }
}
