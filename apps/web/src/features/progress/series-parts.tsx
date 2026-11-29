// What the Progress charts share: how a bucket is named, how counts read, and the small-sample
// notice (PC-07).
import type { ProgressBucket, ProgressPeriod } from "@grifando/contract";

// Below this many buckets with Evaluations, a chart says nothing about a trend (PC-07).
const TREND_MINIMUM = 3;

const DAY_FORMAT = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

export type BucketUnit = "day" | "week";

export const bucketUnit = (period: ProgressPeriod): BucketUnit =>
  period === "all" ? "week" : "day";

// A bucket's first calendar day, as the server names it: read in UTC so no time zone shifts it.
export const bucketLabel = (unit: BucketUnit, bucket: ProgressBucket) => {
  const day = DAY_FORMAT.format(new Date(`${bucket.startDate}T00:00:00.000Z`));
  return unit === "week" ? `Week of ${day}` : day;
};

export const countLabel = (count: number, singular: string, plural: string) =>
  `${count} ${count === 1 ? singular : plural}`;

export const isNonEmpty = (bucket: ProgressBucket) =>
  bucket.evaluationCount > 0;

export const SmallSampleNotice = ({
  nonEmpty,
  unit,
}: {
  readonly nonEmpty: number;
  readonly unit: BucketUnit;
}) =>
  nonEmpty < TREND_MINIMUM ? (
    <p className="bg-muted/40 mt-3 rounded-lg px-3 py-2 text-sm">
      Too few {unit}s with evaluations to read a trend yet.
    </p>
  ) : null;
