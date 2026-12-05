import { setTimeout } from 'node:timers/promises'
import { load } from "cheerio";
import { drizzle } from 'drizzle-orm/postgres';
import { teamsTable } from './schema/team.js';
import { matchesTable } from './schema/match.js';
import { statisticsTable } from './schema/statistic.js';

const competition = 111;
const season = 2011;
const fixtures = [];

console.log("Fetching metadata...")
const metaResponse = await fetch(`https://www.nrl.com/draw/?competition=${competition}&round=1&season=${season}`);
const metaHtml = await metaResponse.text();
const meta$ = load(metaHtml);
const metaData = JSON.parse(meta$('#vue-draw').attr('q-data'));
const rounds = metaData.filterRounds.length;

console.log("Fetching fixtures metadata...");
for (let round = 1; round <= rounds; round++){
  await setTimeout((Math.random() * 2 + 3) * 1000);
  console.info(`Fetching... | Competition: ${competition} | Season = ${season} | round = ${round}`);
  const fixturesResponse = await fetch(`https://www.nrl.com/draw/?competition=${competition}&round=${round}&season=${season}`);
  const fixturesHtml = await fixturesResponse.text();
  const fixtures$ = load(fixturesHtml);
  const fixturesData = JSON.parse(fixtures$('#vue-draw').attr('q-data'));
  fixtures.push(...fixturesData.fixtures);
}

console.log("Fetching fixtures data...")
const fixturesData = [];
for (const [i, fixture] of fixtures.entries()) {
  console.log(`${i + 1} of ${fixtures.length}`);
	await setTimeout((Math.random() * 2 + 3) * 1000);
	const fixtureResponse = await fetch(
		`https://www.nrl.com${fixture.matchCentreUrl}`,
	);
	const fixtureHTML = await fixtureResponse.text();
	const fixture$ = load(fixtureHTML);
	const fixtureData = JSON.parse(fixture$("#vue-match-centre").attr("q-data"));
	fixturesData.push(fixtureData);
}

console.info("Connecting to database...");
const db = drizzle({
  connection: {
    database: 'nrl-scrapper',
    host: 'localhost',
    password: 'admin',
    port: '5432',
    ssl: false,
    user: 'admin'
  }
});
console.info("Connected to database...");

let failedCount = 0;
console.log("Parsing fixtures data...");
for (const [i, fixtureData] of fixturesData.entries()) {
  console.log(`${i + 1} of ${fixturesData.length}`);
  try {
    const parsedMatch = {
      id: parseInt(fixtureData.match.matchId, 10),
    }

    const parsedHomeTeam = {
      id: fixtureData.match.homeTeam.teamId,
    }

    const parsedHomeTeamStatistics = {
      matchId: parsedMatch.id,
      teamId: parsedHomeTeam.id,
      score: fixtureData.match.homeTeam.score,
      completionRate: fixtureData.match.stats.groups[0].stats[2].homeValue.value,
      allRunMetres: fixtureData.match.stats.groups[1].stats[1].homeValue.value,
      postContactMetres: fixtureData.match.stats.groups[1].stats[2].homeValue.value,
      lineBreaks: fixtureData.match.stats.groups[1].stats[3].homeValue.value,
      tackleBreaks: fixtureData.match.stats.groups[1].stats[4].homeValue.value,
      offloads: fixtureData.match.stats.groups[2].stats[0].homeValue.value,
      kickingMetres: fixtureData.match.stats.groups[3].stats[1].homeValue.value,
      effectiveTackle: fixtureData.match.stats.groups[4].stats[0].homeValue.value,
      missedTackles: fixtureData.match.stats.groups[4].stats[2].homeValue.value,
      errors: fixtureData.match.stats.groups[5].stats[0].homeValue.value,
      penaltiesConceded: fixtureData.match.stats.groups[5].stats[1].homeValue.value,
    }

    const parsedAwayTeam = {
      id: fixtureData.match.awayTeam.teamId
    }

    const parsedAwayTeamStatistics = {
      matchId: parsedMatch.id,
      teamId: parsedAwayTeam.id,
      score: fixtureData.match.awayTeam.score,
      completionRate: fixtureData.match.stats.groups[0].stats[2].awayValue.value,
      allRunMetres: fixtureData.match.stats.groups[1].stats[1].awayValue.value,
      postContactMetres: fixtureData.match.stats.groups[1].stats[2].awayValue.value,
      lineBreaks: fixtureData.match.stats.groups[1].stats[3].awayValue.value,
      tackleBreaks: fixtureData.match.stats.groups[1].stats[4].awayValue.value,
      offloads: fixtureData.match.stats.groups[2].stats[0].awayValue.value,
      kickingMetres: fixtureData.match.stats.groups[3].stats[1].awayValue.value,
      effectiveTackle: fixtureData.match.stats.groups[4].stats[0].awayValue.value,
      missedTackles: fixtureData.match.stats.groups[4].stats[2].awayValue.value,
      errors: fixtureData.match.stats.groups[5].stats[0].awayValue.value,
      penaltiesConceded: fixtureData.match.stats.groups[5].stats[1].awayValue.value,
    }

    await db.insert(teamsTable).values([parsedAwayTeam, parsedHomeTeam]).onConflictDoNothing();

    await db.insert(matchesTable).values({
      id: parsedMatch.id,
      homeTeamId: parsedHomeTeam.id,
      awayTeamId: parsedAwayTeam.id,
    }).onConflictDoNothing();

    await db.insert(statisticsTable).values([parsedHomeTeamStatistics, parsedAwayTeamStatistics]).onConflictDoNothing();
  }
  catch {
    failedCount++
    console.log(`FAILED | Competition: ${competition} | Season: ${season} | Round: ${fixtureData.match.roundNumber} | ${fixtureData.match.homeTeam.name} vs ${fixtureData.match.awayTeam.name}`);
  }

//   console.log("Parsing match...");
//   const parsedMatch = {
//     id: parseInt(matchData.match.matchId, 10),
//   }
//
//   console.log("Parsing home team...");
//   const parsedHomeTeam = {
//     id: matchData.match.homeTeam.teamId,
//   }
//
//   console.log("Parsing home team statistics...");
//   const parsedHomeTeamStatistics = {
//     matchId: parsedMatch.id,
//     teamId: parsedHomeTeam.id,
//     score: matchData.match.homeTeam.score,
//     completionRate: matchData.match.stats.groups[0].stats[2].homeValue.value,
//     allRunMetres: matchData.match.stats.groups[1].stats[1].homeValue.value,
//     postContactMetres: matchData.match.stats.groups[1].stats[2].homeValue.value,
//     lineBreaks: matchData.match.stats.groups[1].stats[3].homeValue.value,
//     tackleBreaks: matchData.match.stats.groups[1].stats[4].homeValue.value,
//     offloads: matchData.match.stats.groups[2].stats[0].homeValue.value,
//     kickingMetres: matchData.match.stats.groups[3].stats[1].homeValue.value,
//     effectiveTackle: matchData.match.stats.groups[4].stats[0].homeValue.value,
//     missedTackles: matchData.match.stats.groups[4].stats[2].homeValue.value,
//     errors: matchData.match.stats.groups[5].stats[0].homeValue.value,
//     penaltiesConceded: matchData.match.stats.groups[5].stats[1].homeValue.value,
//   }
//
//   console.log("Parsing away team...");
//   const parsedAwayTeam = {
//     id: matchData.match.awayTeam.teamId
//   }
//
//   console.log("Parsing away team statistics...");
//   const parsedAwayTeamStatistics = {
//     matchId: parsedMatch.id,
//     teamId: parsedAwayTeam.id,
//     score: matchData.match.awayTeam.score,
//     completionRate: matchData.match.stats.groups[0].stats[2].awayValue.value,
//     allRunMetres: matchData.match.stats.groups[1].stats[1].awayValue.value,
//     postContactMetres: matchData.match.stats.groups[1].stats[2].awayValue.value,
//     lineBreaks: matchData.match.stats.groups[1].stats[3].awayValue.value,
//     tackleBreaks: matchData.match.stats.groups[1].stats[4].awayValue.value,
//     offloads: matchData.match.stats.groups[2].stats[0].awayValue.value,
//     kickingMetres: matchData.match.stats.groups[3].stats[1].awayValue.value,
//     effectiveTackle: matchData.match.stats.groups[4].stats[0].awayValue.value,
//     missedTackles: matchData.match.stats.groups[4].stats[2].awayValue.value,
//     errors: matchData.match.stats.groups[5].stats[0].awayValue.value,
//     penaltiesConceded: matchData.match.stats.groups[5].stats[1].awayValue.value,
//   }
//
//   console.log("Inserting teams...");
//   await db.insert(teamsTable).values([parsedAwayTeam, parsedHomeTeam]).onConflictDoNothing();
//
//   console.log(`Inserting match...`)
//   await db.insert(matchesTable).values({
//     id: parsedMatch.id,
//     homeTeamId: parsedHomeTeam.id,
//     awayTeamId: parsedAwayTeam.id,
//   }).onConflictDoNothing();
//
//   console.log("Inserting statistics");
//   await db.insert(statisticsTable).values([parsedHomeTeamStatistics, parsedAwayTeamStatistics]).onConflictDoNothing();
}

db.$client.end();
console.log(`Failed to scrap: ${failedCount}`);
