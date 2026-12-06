import type { MatchRepository } from "../database/MatchRepository.js";
import { Dataset, type DatasetSplit } from "../network/Dataset.js";
import { SPLIT_RATIOS, SPLIT_SEED } from "../network/defaults.js";

export interface LoadedSplit {
  readonly split: DatasetSplit;
  readonly matches: number;
  readonly drawsRemoved: number;
}

/** Reads every stored match and splits it the same way for every command. */
export async function loadDatasetSplit(repository: MatchRepository): Promise<LoadedSplit> {
  const matches = await repository.findAll();
  const { dataset, drawsRemoved } = Dataset.fromMatches(matches);

  if (dataset.size < 20) {
    throw new Error(`Only ${dataset.size} usable matches in the database. Scrape more seasons first.`);
  }

  return { split: dataset.split(SPLIT_RATIOS, SPLIT_SEED), matches: matches.length, drawsRemoved };
}
