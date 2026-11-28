// The Progress Series: a period's work Evaluations of one Rubric Version, bucketed by calendar day
// or ISO week in a time zone (docs/specs/2026-11-23-progress-charts.md, PC-01 to PC-03). Pure, so
// the server and the web app's in-memory client bucket alike.
import type {
  ErrorCategory,
  ProgressPeriod,
  ProgressSeries,
} from "@grifando/contract";
import type { DateTime } from "effect";

/** What a bucket reads of an Evaluation. */
export interface SeriesEvaluation {
  readonly evaluatedAt: string;
  readonly evaluatedEnglishWordCount: number;
  readonly findings: readonly { readonly category: ErrorCategory }[];
}

/**
 * The Progress Series of a period's Evaluations, which the caller has already chosen: those of
 * the period, of one Rubric Version and of the Text Kind filter. Days and weeks are those of
 * `timeZone`, UTC without one (PC-01).
 */
export const progressSeries = (
  _evaluations: readonly SeriesEvaluation[],
  _options: {
    readonly now: Date;
    readonly period: ProgressPeriod;
    readonly timeZone?: DateTime.TimeZone | undefined;
  }
): ProgressSeries => [];
