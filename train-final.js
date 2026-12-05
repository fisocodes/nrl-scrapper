import fs from "node:fs";
import * as tf from "@tensorflow/tfjs";
import { FEATURES, train, test, fitScaler, transform, localWinRate } from "./data.js";

// Configuración final, elegida con la tabla de experimentos
const HIDDEN_LAYERS = [8];
const EPOCHS = 30;
const SEED = 1;

// Normalización con los datos de entrenamiento
const scaler = fitScaler(train);

const toTensors = (set) => ({
  xs: tf.tensor2d(set.map(m => FEATURES.map(f => m[f]))),
  ys: tf.tensor2d(set.map(m => [m.localWins])),
});

const trainData = toTensors(transform(train, scaler));
const testData = toTensors(transform(test, scaler));

// Misma construcción que en los experimentos
function buildModel(hiddenLayers, seed) {
  const model = tf.sequential();

  hiddenLayers.forEach((units, i) => {
    model.add(tf.layers.dense({
      ...(i === 0 ? { inputShape: [FEATURES.length] } : {}),
      units,
      activation: "relu",
      kernelInitializer: tf.initializers.heUniform({ seed: seed + i }),
    }));
  });

  model.add(tf.layers.dense({
    ...(hiddenLayers.length === 0 ? { inputShape: [FEATURES.length] } : {}),
    units: 1,
    activation: "sigmoid",
    kernelInitializer: tf.initializers.glorotUniform({ seed: seed + hiddenLayers.length }),
  }));

  model.compile({
    optimizer: tf.train.adam(0.001),
    loss: "binaryCrossentropy",
    metrics: ["accuracy"],
  });

  return model;
}

// Entrenamiento con un número fijo de épocas
const model = buildModel(HIDDEN_LAYERS, SEED);
await model.fit(trainData.xs, trainData.ys, { epochs: EPOCHS, batchSize: 32, shuffle: true });

// Evaluación final: la única vez que se usa el conjunto de prueba
const [testLoss, testAcc] = model.evaluate(testData.xs, testData.ys).map(t => t.dataSync()[0]);
console.log(`Prueba: loss ${testLoss.toFixed(4)}, exactitud ${(testAcc * 100).toFixed(1)} %`);
console.log(`Referencia (siempre gana el local) en prueba: ${(localWinRate(test) * 100).toFixed(1)} %`);

// Guardar la red
fs.mkdirSync("model", { recursive: true });

await model.save(tf.io.withSaveHandler(async (artifacts) => {
  const weightData = Array.isArray(artifacts.weightData)
    ? Buffer.concat(artifacts.weightData.map(b => Buffer.from(b)))
    : Buffer.from(artifacts.weightData);

  fs.writeFileSync("model/model.json", JSON.stringify({
    modelTopology: artifacts.modelTopology,
    weightSpecs: artifacts.weightSpecs,
  }));
  fs.writeFileSync("model/weights.bin", weightData);

  return { modelArtifactsInfo: { dateSaved: new Date(), modelTopologyType: "JSON" } };
}));

// Guardar la normalización y el orden de las variables
fs.writeFileSync("model/preprocessing.json", JSON.stringify({ features: FEATURES, scaler }, null, 2));

console.log("Red guardada en la carpeta model/");
