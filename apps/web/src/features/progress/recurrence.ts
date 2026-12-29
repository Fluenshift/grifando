// Which Error Categories keep coming back over a period, and which are fading (#495). It reads the
// Progress Series, so it counts what Progress counts: work texts only (docs/adr/0030).
import { ERROR_CATEGORIES } from "@grifando/contract";
import type {
  ErrorCategory,
  ProgressBucket,
  ProgressSeries,
} from "@grifando/contract";

import { isNonEmpty } from "./series-parts";

// Each half needs this many days or weeks with Evaluations before the two are compared.
const HALF_MINIMUM = 2;
// An error seen on one day or week only has no direction yet.
const PRESENT_MINIMUM = 2;
// A rate that moved less than a quarter reads as steady: few texts swing it by chance.
const STEADY = 0.25;

export type Direction = "gone" | "less" | "more" | "steady";

export interface RecurringError {
  readonly category: ErrorCategory;
  /** The second half of the period beside the first; null with too few Evaluations. */
  readonly direction: Direction | null;
  /** The days or weeks with an Evaluation in which the category came up. */
  readonly present: number;
}

/** Findings of one Error Category in some buckets. */
export const findingsOf = (
  buckets: readonly ProgressBucket[],
  category: ErrorCategory
) =>
  buckets.reduce(
    (total, bucket) =>
      total +
      (bucket.categoryDistributions.find((entry) => entry.category === category)
        ?.findingCount ?? 0),
    0
  );

export const wordsOf = (buckets: readonly ProgressBucket[]) =>
  buckets.reduce(
    (total, bucket) => total + bucket.evaluatedEnglishWordCount,
    0
  );

const directionOf = (before: number, after: number): Direction => {
  if (after === 0) {
    return "gone";
  }
  if (before === 0 || after > before * (1 + STEADY)) {
    return "more";
  }
  return after < before * (1 - STEADY) ? "less" : "steady";
};

export const recurringErrors = (
  series: ProgressSeries
): readonly RecurringError[] => {
  const written = series.filter(isNonEmpty);
  const middle = Math.floor(written.length / 2);
  const halves = [written.slice(0, middle), written.slice(middle)] as const;
  const words = halves.map(wordsOf);
  const comparable =
    middle >= HALF_MINIMUM && words.every((count) => count > 0);

  return ERROR_CATEGORIES.map((category) => {
    const [before = 0, after = 0] = halves.map(
      (half, index) => findingsOf(half, category) / (words[index] ?? 1)
    );
    const present = written.filter(
      (bucket) => findingsOf([bucket], category) > 0
    ).length;
    return {
      category,
      direction:
        comparable && present >= PRESENT_MINIMUM
          ? directionOf(before, after)
          : null,
      present,
    };
  })
    .filter(({ present }) => present > 0)
    .toSorted((left, right) => right.present - left.present);
};
