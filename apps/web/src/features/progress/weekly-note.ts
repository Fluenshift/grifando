// The week's note on Progresso (#501), to be built.
import type { ErrorCategory, ProgressSeries } from "@grifando/contract";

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

export const weeklyNote = (days: ProgressSeries): WeeklyNote => ({
  kind: "few",
  thisWeek: days.length,
  weekBefore: days.length,
});
