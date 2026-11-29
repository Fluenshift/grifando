// The Progress Series: a period's work Evaluations of one Rubric Version, bucketed by calendar day
// or ISO week in a time zone (docs/specs/2026-11-23-progress-charts.md, PC-01 to PC-03). Pure, so
// the server and the web app's in-memory client bucket alike.
import type {
  ErrorCategory,
  ProgressBucket,
  ProgressPeriod,
  ProgressSeries,
  ProgressSummary,
  TextKind,
} from "@grifando/contract";
import { TEXT_KINDS } from "@grifando/contract";
import { DateTime } from "effect";

/** What a bucket reads of an Evaluation. */
export interface SeriesEvaluation {
  readonly evaluatedAt: string;
  readonly evaluatedEnglishWordCount: number;
  readonly findings: readonly { readonly category: ErrorCategory }[];
}

type BucketSpan = "day" | "week";

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
const PERIOD_DAYS = { "30-days": 30, "7-days": 7 } as const;
const UTC = DateTime.zoneMakeOffset(0);
// ISO weeks start on Monday.
const WEEK_START = { weekStartsOn: 1 } as const;

// The first instant of the day or the week that holds `instant` in `timeZone`.
const bucketStart = (
  instant: number,
  span: BucketSpan,
  timeZone: DateTime.TimeZone
): DateTime.Zoned =>
  DateTime.startOf(
    DateTime.makeZonedUnsafe(instant, { timeZone }),
    span,
    WEEK_START
  );

// The first instant of the next day or week. Adding a day keeps the wall-clock time, so the sum
// goes back to its day's start: after a day that daylight saving time began at 01:00, every
// later bucket would otherwise start at 01:00.
const nextBucketStart = (start: DateTime.Zoned, span: BucketSpan) =>
  DateTime.startOf(
    DateTime.add(start, span === "day" ? { days: 1 } : { weeks: 1 }),
    span,
    WEEK_START
  );

const isoInstant = (dateTime: DateTime.DateTime) =>
  new Date(DateTime.toEpochMillis(dateTime)).toISOString();

const bucket = (
  from: DateTime.Zoned,
  to: DateTime.Zoned,
  evaluations: readonly SeriesEvaluation[]
): ProgressBucket => {
  const evaluatedEnglishWordCount = evaluations.reduce(
    (total, evaluation) => total + evaluation.evaluatedEnglishWordCount,
    0
  );
  const categories = evaluations.flatMap((evaluation) =>
    evaluation.findings.map((finding) => finding.category)
  );
  const counts = new Map<ErrorCategory, number>();
  for (const category of categories) {
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  return {
    categoryDistributions: [...counts]
      .map(([category, findingCount]) => ({ category, findingCount }))
      .toSorted(
        (left, right) =>
          right.findingCount - left.findingCount ||
          left.category.localeCompare(right.category)
      ),
    evaluatedEnglishWordCount,
    evaluationCount: evaluations.length,
    findingCount: categories.length,
    findingRate:
      evaluatedEnglishWordCount === 0
        ? null
        : (categories.length / evaluatedEnglishWordCount) * 100,
    from: isoInstant(from),
    startDate: DateTime.formatIsoDate(from),
    to: isoInstant(to),
  };
};

// The instants the series runs from and to: a rolling period's, or all history's, from its first
// Evaluation to now or to its last Evaluation, if a clock moved back after it; none without one.
const seriesRange = (
  times: readonly number[],
  now: number,
  period: ProgressPeriod
): { readonly first: number; readonly last: number } | null => {
  if (period !== "all") {
    return { first: now - PERIOD_DAYS[period] * DAY_MILLISECONDS, last: now };
  }
  const ordered = times.toSorted((left, right) => left - right);
  const [first] = ordered;
  return first === undefined
    ? null
    : { first, last: Math.max(now, ordered.at(-1) ?? first) };
};

/**
 * The Progress Series of a period's Evaluations, which the caller has already chosen: those of
 * the period, of one Rubric Version and of the Text Kind filter. Days and weeks are those of
 * `timeZone`, UTC without one (PC-01).
 */
export const progressSeries = (
  evaluations: readonly SeriesEvaluation[],
  {
    now,
    period,
    timeZone = UTC,
  }: {
    readonly now: Date;
    readonly period: ProgressPeriod;
    readonly timeZone?: DateTime.TimeZone | undefined;
  }
): ProgressSeries => {
  const span: BucketSpan = period === "all" ? "week" : "day";
  const times = evaluations.map((evaluation) =>
    Date.parse(evaluation.evaluatedAt)
  );
  const range = seriesRange(times, now.getTime(), period);
  if (range === null) {
    return [];
  }
  const inBucket = Map.groupBy(evaluations, (_evaluation, index) =>
    DateTime.toEpochMillis(bucketStart(times[index] ?? 0, span, timeZone))
  );
  const last = DateTime.toEpochMillis(bucketStart(range.last, span, timeZone));
  const buckets: ProgressBucket[] = [];
  for (
    let from = bucketStart(range.first, span, timeZone);
    DateTime.toEpochMillis(from) <= last;
    from = nextBucketStart(from, span)
  ) {
    buckets.push(
      bucket(
        from,
        nextBucketStart(from, span),
        inBucket.get(DateTime.toEpochMillis(from)) ?? []
      )
    );
  }
  return buckets;
};

/**
 * Every Text Kind's evaluation count, Finding count, English word count and Finding Rate (PC-08),
 * from the period's Evaluations of one Rubric Version, whatever the Text Kind filter. A kind with
 * no Evaluations has no Finding Rate (PC-02).
 */
export const progressByKind = (
  evaluations: readonly (SeriesEvaluation & { readonly textKind: TextKind })[]
): ProgressSummary["byKind"] =>
  TEXT_KINDS.map((textKind) => {
    const ofKind = evaluations.filter(
      (evaluation) => evaluation.textKind === textKind
    );
    const evaluatedEnglishWordCount = ofKind.reduce(
      (total, evaluation) => total + evaluation.evaluatedEnglishWordCount,
      0
    );
    const findingCount = ofKind.reduce(
      (total, evaluation) => total + evaluation.findings.length,
      0
    );
    return {
      evaluatedEnglishWordCount,
      evaluationCount: ofKind.length,
      findingCount,
      findingRate:
        evaluatedEnglishWordCount === 0
          ? null
          : (findingCount / evaluatedEnglishWordCount) * 100,
      textKind,
    };
  });
