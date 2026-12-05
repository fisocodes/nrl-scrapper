import { drizzle } from 'drizzle-orm/postgres';
import { matchesTable } from './schema/match.js';
import { statisticsTable } from './schema/statistic.js';
import { and, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import seedrandom from 'seedrandom';
import * as tf from "@tensorflow/tfjs";

// ---------- 1. Read data ----------
const db = drizzle({
  connection: {
    database: 'nrl-scrapper',
    host: 'localhost',
    password: 'admin',
    port: 5432,
    ssl: false,
    user: 'admin'
  }
});

const homeTeamStatistics = alias(statisticsTable, "homeTeamStatistics");
const awayTeamStatistics = alias(statisticsTable, "awayTeamStatistics");

const matchStatistics = await db
  .select({ homeTeamStatistics, awayTeamStatistics })
  .from(matchesTable)
  .innerJoin(homeTeamStatistics, and(
    eq(matchesTable.id, homeTeamStatistics.matchId),
    eq(matchesTable.homeTeamId, homeTeamStatistics.teamId)
  ))
  .innerJoin(awayTeamStatistics, and(
    eq(matchesTable.id, awayTeamStatistics.matchId),
    eq(matchesTable.awayTeamId, awayTeamStatistics.teamId)
  ));

await db.$client.end();

// ---------- 2–3. Differences and label (draws removed) ----------
const deltaMatchStatistics = matchStatistics
  .filter(({ homeTeamStatistics: hts, awayTeamStatistics: ats }) => hts.score !== ats.score)
  .map(({ homeTeamStatistics: hts, awayTeamStatistics: ats }) => ({
    matchId: hts.matchId,
    localWins: hts.score > ats.score ? 1 : 0,
    completionRate: hts.completionRate - ats.completionRate,
    allRunMetres: hts.allRunMetres - ats.allRunMetres,
    postContactMetres: hts.postContactMetres - ats.postContactMetres,
    lineBreaks: hts.lineBreaks - ats.lineBreaks,
    tackleBreaks: hts.tackleBreaks - ats.tackleBreaks,
    offloads: hts.offloads - ats.offloads,
    kickingMetres: hts.kickingMetres - ats.kickingMetres,
    effectiveTackle: hts.effectiveTackle - ats.effectiveTackle,
    missedTackles: hts.missedTackles - ats.missedTackles,
    errors: hts.errors - ats.errors,
    penaltiesConceded: hts.penaltiesConceded - ats.penaltiesConceded,
  }));

console.log(`Matches: ${matchStatistics.length}, draws removed: ${matchStatistics.length - deltaMatchStatistics.length}`);

// ---------- 4. Shuffle and split ----------
function shuffle(array, random) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

const random = seedrandom("nrl");
const shuffledDeltaMatchStatistics = shuffle([...deltaMatchStatistics], random);

const n = shuffledDeltaMatchStatistics.length;
const trainEnd = Math.floor(n * 0.7);
const validationEnd = Math.floor(n * 0.85);

const train = shuffledDeltaMatchStatistics.slice(0, trainEnd);
const validation = shuffledDeltaMatchStatistics.slice(trainEnd, validationEnd);
const test = shuffledDeltaMatchStatistics.slice(validationEnd);

const localWinRate = (set) => set.filter(m => m.localWins === 1).length / set.length;
console.log("Local win rate (train, validation, test):",
  localWinRate(train), localWinRate(validation), localWinRate(test));

// ---------- 5. Normalize (fitted on training only) ----------
const FEATURES = [
  "completionRate", "allRunMetres", "postContactMetres", "lineBreaks",
  "tackleBreaks", "offloads", "kickingMetres", "effectiveTackle",
  "missedTackles", "errors", "penaltiesConceded",
];

function fitScaler(set) {
  const scaler = {};
  for (const feature of FEATURES) {
    const values = set.map(m => m[feature]);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length;
    scaler[feature] = { mean, std: Math.sqrt(variance) || 1 };
  }
  return scaler;
}

function transform(set, scaler) {
  return set.map(m => {
    const normalized = { ...m };
    for (const feature of FEATURES) {
      const { mean, std } = scaler[feature];
      normalized[feature] = (m[feature] - mean) / std;
    }
    return normalized;
  });
}

const scaler = fitScaler(train);
const trainNorm = transform(train, scaler);
const validationNorm = transform(validation, scaler);
const testNorm = transform(test, scaler); // not used until the final evaluation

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
