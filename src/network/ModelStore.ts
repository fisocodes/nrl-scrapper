import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ScalerState } from "./StandardScaler.js";
import { tf } from "./tensorflow.js";

/** Everything besides the weights that is needed to use a saved model. */
export interface ModelMetadata {
  /** Input names in the order the network expects them. */
  readonly features: readonly string[];
  readonly scaler: ScalerState;
  readonly hiddenLayers: readonly number[];
  readonly learningRate: number;
  readonly epochs: number;
  readonly seed: number;
  readonly trainedAt: string;
  readonly trainingSamples: number;
  readonly test: {
    readonly samples: number;
    readonly loss: number;
    readonly accuracy: number;
    /** Accuracy of always predicting a home win on the same test set. */
    readonly baselineAccuracy: number;
  };
}

export interface StoredModel {
  readonly model: tf.LayersModel;
  readonly metadata: ModelMetadata;
}

const TOPOLOGY_FILE = "model.json";
const WEIGHTS_FILE = "weights.bin";
const METADATA_FILE = "metadata.json";

/**
 * Saves and loads the trained model as three files in one folder.
 * The pure JavaScript build of TensorFlow.js cannot write to disk by itself,
 * so the model artifacts are written and read here.
 */
export class ModelStore {
  constructor(readonly directory: string) {}

  async exists(): Promise<boolean> {
    try {
      await stat(path.join(this.directory, METADATA_FILE));
      return true;
    } catch {
      return false;
    }
  }

  async save(model: tf.LayersModel, metadata: ModelMetadata): Promise<void> {
    await mkdir(this.directory, { recursive: true });

    await model.save(
      tf.io.withSaveHandler(async (artifacts) => {
        const weights = artifacts.weightData ?? new ArrayBuffer(0);
        const buffer = Array.isArray(weights)
          ? Buffer.concat(weights.map((part) => Buffer.from(part)))
          : Buffer.from(weights as ArrayBuffer);

        await writeFile(
          path.join(this.directory, TOPOLOGY_FILE),
          JSON.stringify({ modelTopology: artifacts.modelTopology, weightSpecs: artifacts.weightSpecs }),
        );
        await writeFile(path.join(this.directory, WEIGHTS_FILE), buffer);

        return { modelArtifactsInfo: { dateSaved: new Date(), modelTopologyType: "JSON" } };
      }),
    );

    await writeFile(path.join(this.directory, METADATA_FILE), JSON.stringify(metadata, null, 2));
  }

  async load(): Promise<StoredModel> {
    if (!(await this.exists())) {
      throw new Error(`No trained model found in "${this.directory}". Train one first.`);
    }

    const { modelTopology, weightSpecs } = JSON.parse(
      await readFile(path.join(this.directory, TOPOLOGY_FILE), "utf8"),
    ) as Pick<tf.io.ModelArtifacts, "modelTopology" | "weightSpecs">;

    const file = await readFile(path.join(this.directory, WEIGHTS_FILE));
    const weightData = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;

    const model = await tf.loadLayersModel(tf.io.fromMemory({ modelTopology, weightSpecs, weightData }));
    const metadata = JSON.parse(await readFile(path.join(this.directory, METADATA_FILE), "utf8")) as ModelMetadata;

    return { model, metadata };
  }

  async loadMetadata(): Promise<ModelMetadata | undefined> {
    if (!(await this.exists())) return undefined;
    return JSON.parse(await readFile(path.join(this.directory, METADATA_FILE), "utf8")) as ModelMetadata;
  }
}
