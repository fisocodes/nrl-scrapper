import { setTimeout as sleep } from "node:timers/promises";
import { load } from "cheerio";
import type { ScraperConfig } from "../config/config.js";
import { RequestThrottler } from "./RequestThrottler.js";
import type { DrawPage, MatchCentrePage } from "./types.js";

const BASE_URL = "https://www.nrl.com";

/** Status codes that mean "slow down and try again later". */
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

export class NrlRequestError extends Error {
  constructor(
    message: string,
    readonly url: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "NrlRequestError";
  }
}

/**
 * HTTP client for NRL.com.
 * NRL.com renders its pages with the data embedded as JSON in a `q-data` attribute;
 * this client downloads a page and returns that JSON.
 */
export class NrlClient {
  private readonly throttler: RequestThrottler;

  constructor(private readonly config: ScraperConfig) {
    this.throttler = new RequestThrottler(config.minDelayMs, config.maxDelayMs);
  }

  getDraw(season: number, round: number): Promise<DrawPage> {
    const url = `${BASE_URL}/draw/?competition=${this.config.competitionId}&round=${round}&season=${season}`;
    return this.fetchEmbeddedData<DrawPage>(url, "#vue-draw");
  }

  /** @param path The `matchCentreUrl` of a fixture, e.g. `/draw/nrl-premiership/2026/round-1/knights-v-cowboys/`. */
  getMatchCentre(path: string): Promise<MatchCentrePage> {
    return this.fetchEmbeddedData<MatchCentrePage>(`${BASE_URL}${path}`, "#vue-match-centre");
  }

  private async fetchEmbeddedData<T>(url: string, selector: string): Promise<T> {
    const html = await this.fetchWithRetries(url);
    const raw = load(html)(selector).attr("q-data");
    if (!raw) {
      throw new NrlRequestError(`The page has no data in ${selector}.`, url);
    }
    return JSON.parse(raw) as T;
  }

  /** Retries failed requests with an increasing pause: 5 s, 15 s, 45 s, ... */
  private async fetchWithRetries(url: string): Promise<string> {
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      if (attempt > 0) {
        await sleep(5000 * 3 ** (attempt - 1));
      }
      await this.throttler.wait();

      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(this.config.requestTimeoutMs) });
        if (response.ok) {
          return await response.text();
        }

        lastError = new NrlRequestError(`NRL.com answered ${response.status}.`, url, response.status);
        if (!RETRYABLE_STATUSES.has(response.status)) break;
      } catch (error) {
        // Network errors and timeouts are worth retrying.
        lastError = new NrlRequestError(`Could not reach NRL.com (${describeNetworkError(error)}).`, url);
      }
    }

    throw lastError instanceof Error ? lastError : new NrlRequestError("The request failed.", url);
  }
}

/** Turns fetch's generic "fetch failed" into the underlying reason, e.g. a timeout or a refused connection. */
function describeNetworkError(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === "TimeoutError") return "the request timed out";
    const cause = error.cause;
    if (cause instanceof Error) return (cause as NodeJS.ErrnoException).code ?? cause.message;
    return error.message;
  }
  return String(error);
}
