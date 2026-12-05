import { drizzle } from 'drizzle-orm/postgres';
import { matchesTable } from './schema/match.js';
import { statisticsTable } from './schema/statistic.js';
import { and, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import seedrandom from 'seedrandom';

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

// ---------- 5. Normalization helpers ----------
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

export { FEATURES, train, validation, test, fitScaler, transform, localWinRate };
