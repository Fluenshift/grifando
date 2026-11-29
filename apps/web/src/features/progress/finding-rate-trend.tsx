// The Finding Rate over time (PC-05 to PC-07): one point per day of a 7- or 30-day period, or per
// week of all history, drawn from the Progress Series the server returns (PC-01). Self-contained,
// so the redesign (#333) can move it.
import type {
  ProgressBucket,
  ProgressPeriod,
  ProgressSeries,
  TextKind,
} from "@grifando/contract";
import { Link } from "@tanstack/react-router";
import { useId } from "react";

// Below this many buckets with Evaluations, a line says nothing about a trend (PC-07).
const TREND_MINIMUM = 3;

const numberFormatter = new Intl.NumberFormat("en", {
  maximumFractionDigits: 1,
});

const formatRate = (value: number) =>
  value > 0 && value < 0.1 ? "<0.1" : numberFormatter.format(value);

// A bucket's first calendar day, as the server names it: read in UTC so no time zone shifts it.
const formatDay = (startDate: string) =>
  new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(`${startDate}T00:00:00.000Z`));

const countLabel = (count: number, singular: string, plural: string) =>
  `${count} ${count === 1 ? singular : plural}`;

type Point = ProgressBucket & { readonly findingRate: number };

const isPoint = (bucket: ProgressBucket): bucket is Point =>
  bucket.findingRate !== null;

// Runs of consecutive buckets with Evaluations: an empty bucket breaks the line (PC-02).
const runsOf = (series: ProgressSeries) => {
  const runs: { readonly index: number; readonly point: Point }[][] = [[]];
  for (const [index, bucket] of series.entries()) {
    if (isPoint(bucket)) {
      runs.at(-1)?.push({ index, point: bucket });
    } else if ((runs.at(-1)?.length ?? 0) > 0) {
      runs.push([]);
    }
  }
  return runs.filter((run) => run.length > 0);
};

const rateLabel = (rate: number) =>
  `${formatRate(rate)} ${rate === 1 ? "finding" : "findings"} per 100 words`;

export const FindingRateTrend = ({
  period,
  series,
  textKind,
}: {
  readonly period: ProgressPeriod;
  readonly series: ProgressSeries;
  readonly textKind: TextKind | undefined;
}) => {
  const descriptionId = useId();
  const unit = period === "all" ? "week" : "day";
  const label = (bucket: ProgressBucket) =>
    unit === "week"
      ? `Week of ${formatDay(bucket.startDate)}`
      : formatDay(bucket.startDate);
  const points = series.filter(isPoint);
  const [first] = points;
  const last = points.at(-1);
  if (first === undefined || last === undefined) {
    return null;
  }
  const highest = Math.max(...points.map(({ findingRate }) => findingRate));
  const x = (index: number) => ((index + 0.5) / series.length) * 100;
  // A flat line of zeros still sits on the baseline, never divides by zero.
  const y = (rate: number) =>
    highest === 0 ? 100 : 100 - (rate / highest) * 90;
  const description = [
    `${points.length} of ${countLabel(series.length, unit, `${unit}s`)} ${points.length === 1 ? "has" : "have"} evaluations.`,
    first === last
      ? `The finding rate was ${formatRate(first.findingRate)} per 100 words on ${label(first)}.`
      : `The finding rate was ${formatRate(first.findingRate)} per 100 words on ${label(first)} and ${formatRate(last.findingRate)} per 100 words on ${label(last)}.`,
  ].join(" ");

  return (
    <figure
      aria-describedby={descriptionId}
      aria-label="Finding rate over time"
      className="border-b p-4 sm:p-6"
    >
      <figcaption>
        <h2 className="text-base font-semibold">Finding rate over time</h2>
        <p className="text-muted-foreground mt-1 text-sm" id={descriptionId}>
          {description}
        </p>
      </figcaption>
      {points.length < TREND_MINIMUM ? (
        <p className="bg-muted/40 mt-3 rounded-lg px-3 py-2 text-sm">
          Too few {unit}s with evaluations to read a trend yet.
        </p>
      ) : null}

      <div className="mt-4 flex gap-3">
        <div
          aria-hidden="true"
          className="text-muted-foreground flex h-40 flex-col justify-between text-right text-xs tabular-nums"
        >
          <span>{formatRate(highest)}</span>
          <span>0</span>
        </div>
        <div className="border-foreground/20 relative h-40 flex-1 border-b border-l">
          <svg
            aria-hidden="true"
            className="text-foreground/60 absolute inset-0 h-full w-full overflow-visible"
            preserveAspectRatio="none"
            viewBox="0 0 100 100"
          >
            {runsOf(series)
              .filter((run) => run.length > 1)
              .map((run) => (
                <polyline
                  data-trend-line=""
                  fill="none"
                  key={run[0]?.point.from}
                  points={run
                    .map(
                      ({ index, point }) =>
                        `${x(index)},${y(point.findingRate)}`
                    )
                    .join(" ")}
                  stroke="currentColor"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
          </svg>
          {series.map((bucket, index) =>
            isPoint(bucket) ? (
              <Link
                aria-label={`${label(bucket)}: ${rateLabel(bucket.findingRate)}, ${countLabel(bucket.evaluationCount, "evaluation", "evaluations")}`}
                className="group focus-visible:ring-ring absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full outline-none focus-visible:ring-2"
                key={bucket.from}
                search={{
                  from: bucket.from,
                  insight: "bucket",
                  period,
                  textKind,
                  to: bucket.to,
                }}
                style={{
                  left: `${x(index)}%`,
                  top: `${y(bucket.findingRate)}%`,
                }}
                to="/progress"
              >
                {/* A 24-pixel target around a smaller dot, so close days stay tappable. */}
                <span className="bg-foreground size-2.5 rounded-full transition-transform group-hover:scale-125" />
              </Link>
            ) : null
          )}
        </div>
      </div>
      <div
        aria-hidden="true"
        className="text-muted-foreground mt-1 flex justify-between pl-8 text-xs"
      >
        <span>{label(series[0] ?? first)}</span>
        <span>{label(series.at(-1) ?? last)}</span>
      </div>

      <details className="mt-4 text-sm">
        <summary className="text-muted-foreground cursor-pointer">
          Show the numbers
        </summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <caption className="sr-only">Finding rate by {unit}</caption>
          <thead className="text-muted-foreground text-xs">
            <tr>
              <th scope="col">{unit === "week" ? "Week" : "Day"}</th>
              <th scope="col">Findings per 100 words</th>
              <th scope="col">Evaluations</th>
            </tr>
          </thead>
          <tbody>
            {series.map((bucket) => (
              <tr className="border-t" key={bucket.from}>
                <th className="py-1 font-normal" scope="row">
                  {label(bucket)}
                </th>
                {bucket.findingRate === null ? (
                  <td className="text-muted-foreground" colSpan={2}>
                    No evaluations
                  </td>
                ) : (
                  <>
                    <td>{formatRate(bucket.findingRate)}</td>
                    <td>{bucket.evaluationCount}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
};
