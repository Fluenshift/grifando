// The week's note on Progresso (#501): the last 7 days beside the 7 before them, from the counts the
// Progress Series already holds. No model runs.
import { ERROR_CATEGORIES } from "@grifando/contract";
import type {
  ErrorCategory,
  ProgressBucket,
  ProgressSeries,
} from "@grifando/contract";

import { findingsOf, wordsOf } from "./recurrence";

const WEEK = 7;
// Fewer Evaluations than this in either week say nothing about a change.
const WEEK_MINIMUM = 2;

/** One Error Category's Findings per 100 words, the week before and this week. */
export interface WeekChange {
  readonly after: number;
  readonly before: number;
  readonly category: ErrorCategory;
}

export type WeeklyNote =
  | {
      readonly kind: "few";
      readonly thisWeek: number;
      readonly weekBefore: number;
    }
  | {
      /** The category that fell the most, if any fell. */
      readonly dropped: WeekChange | null;
      readonly kind: "note";
      /** The category that rose the most, if any rose. */
      readonly rose: WeekChange | null;
    };

const evaluationsIn = (buckets: readonly ProgressBucket[]) =>
  buckets.reduce((total, bucket) => total + bucket.evaluationCount, 0);

/** The note of a daily series that covers at least the last 14 days, its last bucket being today. */
export const weeklyNote = (days: ProgressSeries): WeeklyNote => {
  const after = days.slice(-WEEK);
  const before = days.slice(-2 * WEEK, -WEEK);
  const thisWeek = evaluationsIn(after);
  const weekBefore = evaluationsIn(before);
  if (
    Math.min(thisWeek, weekBefore) < WEEK_MINIMUM ||
    Math.min(wordsOf(after), wordsOf(before)) === 0
  ) {
    return { kind: "few", thisWeek, weekBefore };
  }

  const changes = ERROR_CATEGORIES.map((category): WeekChange => ({
    after: (findingsOf(after, category) / wordsOf(after)) * 100,
    before: (findingsOf(before, category) / wordsOf(before)) * 100,
    category,
  })).toSorted(
    (left, right) => left.after - left.before - (right.after - right.before)
  );
  const [first] = changes;
  const last = changes.at(-1);
  return {
    dropped: first !== undefined && first.after < first.before ? first : null,
    kind: "note",
    rose: last !== undefined && last.after > last.before ? last : null,
  };
};
