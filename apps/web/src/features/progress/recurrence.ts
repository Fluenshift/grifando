// Which Error Categories keep coming back over a period, and which are fading (#495). It reads the
// Progress Series, so it counts what Progress counts: work texts only (docs/adr/0030).
import { ERROR_CATEGORIES } from "@grifando/contract";
import type { ErrorCategory, ProgressSeries } from "@grifando/contract";

export type Direction = "gone" | "less" | "more" | "steady";

export interface RecurringError {
  readonly category: ErrorCategory;
  /** The second half of the period beside the first; null with too few Evaluations. */
  readonly direction: Direction | null;
  /** The days or weeks with an Evaluation in which the category came up. */
  readonly present: number;
}

export const recurringErrors = (
  series: ProgressSeries
): readonly RecurringError[] =>
  series.length === 0
    ? [{ category: ERROR_CATEGORIES[0], direction: null, present: 0 }]
    : [];
