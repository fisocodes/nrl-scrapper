import { setTimeout as sleep } from "node:timers/promises";

/**
 * Keeps a random pause between consecutive requests so the scraper
 * never sends requests to NRL.com faster than a person browsing would.
 */
export class RequestThrottler {
  private lastRequestAt = 0;

  constructor(
    private readonly minDelayMs: number,
    private readonly maxDelayMs: number,
    private readonly random: () => number = Math.random,
  ) {
    if (minDelayMs < 0 || maxDelayMs < minDelayMs) {
      throw new Error("The throttler needs 0 <= minDelayMs <= maxDelayMs.");
    }
  }

  /** Waits until enough time has passed since the previous request. */
  async wait(): Promise<void> {
    const delay = this.minDelayMs + this.random() * (this.maxDelayMs - this.minDelayMs);
    const elapsed = Date.now() - this.lastRequestAt;
    if (elapsed < delay) {
      await sleep(delay - elapsed);
    }
    this.lastRequestAt = Date.now();
  }
}
