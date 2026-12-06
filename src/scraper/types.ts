/**
 * The subset of NRL.com's embedded page data that the scraper relies on.
 * NRL.com sends more fields; only the ones read here are typed.
 */

/** A fixture listed on a draw (round) page. */
export interface DrawFixture {
  readonly type: string;
  readonly roundTitle: string;
  readonly matchState: string;
  readonly matchCentreUrl: string;
  readonly homeTeam: { readonly nickName: string };
  readonly awayTeam: { readonly nickName: string };
}

/** Data embedded in a draw page, e.g. https://www.nrl.com/draw/?competition=111&round=1&season=2026 */
export interface DrawPage {
  readonly fixtures: readonly DrawFixture[];
  readonly filterRounds: readonly { readonly name: string; readonly value: number }[];
}

export interface StatisticValue {
  readonly value: number;
}

export interface MatchCentreStatistic {
  readonly title: string;
  readonly homeValue: StatisticValue;
  readonly awayValue: StatisticValue;
}

export interface MatchCentreTeam {
  readonly teamId: number;
  readonly nickName: string;
  readonly score: number;
}

/** Data embedded in a match centre page. */
export interface MatchCentrePage {
  readonly match: {
    readonly matchId: string;
    readonly matchState: string;
    readonly roundNumber: number;
    readonly homeTeam: MatchCentreTeam;
    readonly awayTeam: MatchCentreTeam;
    readonly stats?: {
      readonly groups: readonly { readonly title: string; readonly stats: readonly MatchCentreStatistic[] }[];
    };
  };
}

/** Fixtures that have finished and have a match centre page. */
export function isCompletedMatch(fixture: DrawFixture): boolean {
  return fixture.type === "Match" && fixture.matchState === "FullTime";
}
