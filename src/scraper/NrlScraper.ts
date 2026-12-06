import type { MatchRepository } from "../database/MatchRepository.js";
import type { MatchParser } from "./MatchParser.js";
import type { NrlClient } from "./NrlClient.js";
import { isCompletedMatch, type DrawFixture } from "./types.js";

export type MatchOutcome = "saved" | "existing" | "failed";

/** Reported after each match the scraper processes. */
export interface MatchProgress {
  readonly season: number;
  readonly index: number;
  readonly total: number;
  readonly label: string;
  readonly outcome: MatchOutcome;
  readonly error?: string;
}

/**
 * Observer for scraping progress. Every callback is optional, so a caller
 * (for example the terminal UI) only implements what it wants to show.
 */
export interface ScrapeListener {
  onStatus?(message: string): void;
  onSeasonFixtures?(season: number, fixtures: number): void;
  /** The season's draw could not be read, so the whole season was skipped. */
  onSeasonFailed?(season: number, reason: string): void;
  onMatch?(progress: MatchProgress): void;
}

export interface ScrapeFailure {
  readonly season: number;
  readonly label: string;
  readonly reason: string;
}

export interface ScrapeSummary {
  readonly saved: number;
  readonly existing: number;
  readonly failures: readonly ScrapeFailure[];
}

/**
 * Downloads every completed match of one or more seasons and stores it.
 * It coordinates the HTTP client, the parser and the repository, which are injected
 * so each part can be replaced (for example with fakes in tests).
 */
export class NrlScraper {
  constructor(
    private readonly client: NrlClient,
    private readonly parser: MatchParser,
    private readonly repository: MatchRepository,
  ) {}

  async scrapeSeasons(seasons: readonly number[], listener: ScrapeListener = {}): Promise<ScrapeSummary> {
    let saved = 0;
    let existing = 0;
    const failures: ScrapeFailure[] = [];

    for (const season of seasons) {
      let fixtures: DrawFixture[];
      try {
        fixtures = await this.listCompletedFixtures(season, listener);
      } catch (error) {
        // Without the draw there is nothing to scrape for this season; move on to the next one.
        const reason = error instanceof Error ? error.message : String(error);
        failures.push({ season, label: "draw", reason });
        listener.onSeasonFailed?.(season, reason);
        continue;
      }
      listener.onSeasonFixtures?.(season, fixtures.length);

      for (const [index, fixture] of fixtures.entries()) {
        const label = `${fixture.roundTitle}: ${fixture.homeTeam.nickName} v ${fixture.awayTeam.nickName}`;
        const progress = { season, index: index + 1, total: fixtures.length, label };

        try {
          const page = await this.client.getMatchCentre(fixture.matchCentreUrl);
          const match = this.parser.parse(page);
          const isNew = await this.repository.save(match);

          if (isNew) saved++;
          else existing++;
          listener.onMatch?.({ ...progress, outcome: isNew ? "saved" : "existing" });
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          failures.push({ season, label, reason });
          listener.onMatch?.({ ...progress, outcome: "failed", error: reason });
        }
      }
    }

    return { saved, existing, failures };
  }

  /** Reads every round of the season's draw and keeps the matches that have finished. */
  private async listCompletedFixtures(season: number, listener: ScrapeListener): Promise<DrawFixture[]> {
    listener.onStatus?.(`Reading the ${season} draw...`);
    const firstRound = await this.client.getDraw(season, 1);
    const rounds = firstRound.filterRounds.map((round) => round.value).sort((a, b) => a - b);

    const fixtures: DrawFixture[] = [];
    for (const round of rounds) {
      listener.onStatus?.(`Reading the ${season} draw: round ${round} of ${rounds.length}...`);
      const page = round === 1 ? firstRound : await this.client.getDraw(season, round);
      fixtures.push(...page.fixtures.filter(isCompletedMatch));
    }
    return fixtures;
  }
}
