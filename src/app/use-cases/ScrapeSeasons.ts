import type { ScrapeListener, ScrapeSummary } from "../../scraper/NrlScraper.js";
import type { ServiceContainer } from "../ServiceContainer.js";

/** Downloads and stores every finished match of the given seasons. */
export class ScrapeSeasons {
  constructor(private readonly services: ServiceContainer) {}

  execute(firstSeason: number, lastSeason: number, listener?: ScrapeListener): Promise<ScrapeSummary> {
    if (lastSeason < firstSeason) {
      throw new Error("The last season must not be earlier than the first one.");
    }
    const seasons = Array.from({ length: lastSeason - firstSeason + 1 }, (_, i) => firstSeason + i);
    return this.services.scraper.scrapeSeasons(seasons, listener);
  }
}
