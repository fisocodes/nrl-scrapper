import fs from "node:fs";
import * as tf from "@tensorflow/tfjs";
import { drizzle } from "drizzle-orm/postgres";
import { and, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { matchesTable } from "./schema/match.js";
import { statisticsTable } from "./schema/statistic.js";

const matchId = Number(process.argv[2]);
if (!matchId) {
  console.error("Uso: node predict.js <matchId>");
  process.exit(1);
}

// 1. Cargar la red y la normalización
const { modelTopology, weightSpecs } = JSON.parse(fs.readFileSync("model/model.json", "utf8"));
const weightsFile = fs.readFileSync("model/weights.bin");
const weightData = weightsFile.buffer.slice(
  weightsFile.byteOffset,
  weightsFile.byteOffset + weightsFile.byteLength,
);

const model = await tf.loadLayersModel(tf.io.fromMemory({ modelTopology, weightSpecs, weightData }));
const { features, scaler } = JSON.parse(fs.readFileSync("model/preprocessing.json", "utf8"));

// 2. Leer las estadísticas del partido
const db = drizzle({
  connection: {
    database: "nrl-scrapper",
    host: "localhost",
    password: "admin",
    port: 5432,
    ssl: false,
    user: "admin",
  },
});

const homeTeamStatistics = alias(statisticsTable, "homeTeamStatistics");
const awayTeamStatistics = alias(statisticsTable, "awayTeamStatistics");

const [row] = await db
  .select({ homeTeamStatistics, awayTeamStatistics })
  .from(matchesTable)
  .innerJoin(homeTeamStatistics, and(
    eq(matchesTable.id, homeTeamStatistics.matchId),
    eq(matchesTable.homeTeamId, homeTeamStatistics.teamId),
  ))
  .innerJoin(awayTeamStatistics, and(
    eq(matchesTable.id, awayTeamStatistics.matchId),
    eq(matchesTable.awayTeamId, awayTeamStatistics.teamId),
  ))
  .where(eq(matchesTable.id, matchId));

await db.$client.end();

if (!row) {
  console.error(`No se encontró el partido ${matchId}`);
  process.exit(1);
}

// 3. Diferencia local − visitante y normalización, igual que en el entrenamiento
const { homeTeamStatistics: hts, awayTeamStatistics: ats } = row;
const input = features.map(f => (hts[f] - ats[f] - scaler[f].mean) / scaler[f].std);

// 4. Clasificar
const probability = model.predict(tf.tensor2d([input])).dataSync()[0];

console.log(`Probabilidad de que gane el local: ${(probability * 100).toFixed(1)} %`);
console.log(`Clasificación: ${probability > 0.5 ? "gana el local" : "gana el visitante"}`);
console.log(`Resultado real: ${hts.score} – ${ats.score}`);
