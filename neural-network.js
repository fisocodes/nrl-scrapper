import * as tf from "@tensorflow/tfjs";
import { FEATURES, train, validation, fitScaler, transform, localWinRate } from "./data.js";

// ---------- 5. Normalize (fitted on training only) ----------
const scaler = fitScaler(train);
const trainNorm = transform(train, scaler);
const validationNorm = transform(validation, scaler);

// ---------- 6. Experiments ----------
const toTensors = (set) => ({
  xs: tf.tensor2d(set.map(m => FEATURES.map(f => m[f]))),
  ys: tf.tensor2d(set.map(m => [m.localWins])),
});

const trainData = toTensors(trainNorm);
const validationData = toTensors(validationNorm);

// Builds a network with the given hidden layers, e.g. [], [8] or [8, 4]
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

// Trains once and returns the results at the epoch with the lowest val_loss
async function trainOnce(hiddenLayers, seed) {
  const model = buildModel(hiddenLayers, seed);

  const history = await model.fit(trainData.xs, trainData.ys, {
    epochs: 200,
    batchSize: 32,
    shuffle: true,
    validationData: [validationData.xs, validationData.ys],
    callbacks: tf.callbacks.earlyStopping({ monitor: "val_loss", patience: 15 }),
  });

  const { val_loss, val_acc } = history.history;
  const bestValLoss = Math.min(...val_loss);
  const bestEpoch = val_loss.indexOf(bestValLoss);

  model.dispose(); // frees the memory used by this network

  return { valLoss: bestValLoss, valAcc: val_acc[bestEpoch], epoch: bestEpoch + 1 };
}

const ARCHITECTURES = [[], [4], [8], [16], [4, 2], [8, 4], [16, 8]];
const SEEDS = [1, 2, 3, 4, 5];

const runs = [];
const summary = [];

for (const architecture of ARCHITECTURES) {
  const name = architecture.length === 0 ? "0 capas" : architecture.join("-");
  const results = [];

  for (const seed of SEEDS) {
    const result = await trainOnce(architecture, seed);
    results.push(result);

    runs.push({
      arquitectura: name,
      semilla: seed,
      val_loss: result.valLoss.toFixed(4),
      val_acc: `${(result.valAcc * 100).toFixed(1)} %`,
      epoca: result.epoch,
    });
    console.log(`Listo: ${name}, semilla ${seed}`);
  }

  const average = (key) => results.reduce((sum, r) => sum + r[key], 0) / results.length;
  const accuracies = results.map(r => r.valAcc * 100);

  summary.push({
    arquitectura: name,
    val_loss: average("valLoss").toFixed(4),
    val_acc: `${(average("valAcc") * 100).toFixed(1)} %`,
    rango: `${Math.min(...accuracies).toFixed(1)}–${Math.max(...accuracies).toFixed(1)} %`,
    epoca: Math.round(average("epoch")),
  });
}

console.log("\nTodos los entrenamientos:");
console.table(runs);

console.log("\nPromedio por arquitectura (semillas 1 a 5):");
console.table(summary);

console.log(`Referencia (siempre gana el local) en validación: ${(localWinRate(validation) * 100).toFixed(1)} %`);
