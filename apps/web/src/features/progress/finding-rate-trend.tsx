// The Finding Rate over time (PC-05 to PC-07): one point per day of a 7- or 30-day period, or per
// week of all history, drawn from the Progress Series the server returns (PC-01), on graph paper
// with the highlighter under the line and each point in red pen (docs/adr/0054). The point whose
// evidence is open is marked by a ring, a shape rather than a color, and by aria-current (#392).
import type {
  ProgressBucket,
  ProgressPeriod,
  ProgressSeries,
  TextKind,
} from "@grifando/contract";
import { Link } from "@tanstack/react-router";
import { useId } from "react";

import {
  SmallSampleNotice,
  bucketLabel,
  bucketUnit,
  countLabel,
  coverageSentence,
  formatRate,
  rateLabel,
} from "./series-parts";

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

export const FindingRateTrend = ({
  period,
  selectedBucket,
  series,
  textKind,
}: {
  readonly period: ProgressPeriod;
  /** The bucket whose evidence is open, as the route's search names it. */
  readonly selectedBucket: Pick<ProgressBucket, "from" | "to"> | undefined;
  readonly series: ProgressSeries;
  readonly textKind: TextKind | undefined;
}) => {
  const headingId = useId();
  const descriptionId = useId();
  const unit = bucketUnit(period);
  const label = (bucket: ProgressBucket) => bucketLabel(unit, bucket);
  const isSelected = (bucket: ProgressBucket) =>
    bucket.from === selectedBucket?.from && bucket.to === selectedBucket.to;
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
    coverageSentence(points.length, series.length, unit),
    first === last
      ? `A taxa foi de ${rateLabel(first.findingRate)} em ${label(first)}.`
      : `A taxa foi de ${rateLabel(first.findingRate)} em ${label(first)} e de ${formatRate(last.findingRate)} em ${label(last)}.`,
  ].join(" ");
  const title =
    unit === "week"
      ? "Taxa de erros, semana a semana"
      : "Taxa de erros, dia a dia";

  return (
    <figure aria-describedby={descriptionId} aria-labelledby={headingId}>
      <figcaption>
        <h2 className="text-heading-sm" id={headingId}>
          {title}
        </h2>
        <p className="text-ink-3 mt-1 mb-3 text-sm">
          Erros por 100 palavras em cada {unit === "week" ? "semana" : "dia"}{" "}
          com avaliações. {unit === "week" ? "Semanas" : "Dias"} sem texto ficam
          em branco, sem ponto.
        </p>
      </figcaption>

      <div className="graph-paper flex gap-2 px-2 pt-3 pb-1">
        <div
          aria-hidden="true"
          className="text-ink-3 flex h-56 flex-col justify-between text-right text-xs tabular-nums"
        >
          <span>{formatRate(highest)}</span>
          <span>0</span>
        </div>
        <div className="relative h-56 flex-1">
          <svg
            aria-hidden="true"
            className="absolute inset-0 h-full w-full overflow-visible"
            preserveAspectRatio="none"
            viewBox="0 0 100 100"
          >
            {runsOf(series).map((run) => {
              const line = run
                .map(
                  ({ index, point }) => `${x(index)},${y(point.findingRate)}`
                )
                .join(" ");
              const left = x(run[0]?.index ?? 0);
              const right = x(run.at(-1)?.index ?? 0);
              return (
                <g key={run[0]?.point.from}>
                  {run.length > 1 ? (
                    <>
                      <polygon
                        className="fill-highlighter/30"
                        points={`${left},100 ${line} ${right},100`}
                      />
                      <polyline
                        className="stroke-ink"
                        data-trend-line=""
                        fill="none"
                        points={line}
                        strokeLinejoin="round"
                        strokeWidth="1.8"
                        vectorEffect="non-scaling-stroke"
                      />
                    </>
                  ) : null}
                </g>
              );
            })}
          </svg>
          {series.map((bucket, index) =>
            isPoint(bucket) ? (
              <Link
                // The value the router itself writes on a link to the current address.
                aria-current={isSelected(bucket) ? "page" : undefined}
                aria-label={`${label(bucket)}: ${rateLabel(bucket.findingRate)}, ${countLabel(bucket.evaluationCount, "avaliação", "avaliações")}`}
                className="group absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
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
                {isSelected(bucket) ? (
                  <span
                    className="border-pen absolute inset-0 rounded-full border-2"
                    data-selection-mark=""
                  />
                ) : null}
                <span className="border-pen bg-paper size-2.5 rounded-full border-2 transition-transform group-hover:scale-125" />
              </Link>
            ) : null
          )}
        </div>
      </div>
      <div
        aria-hidden="true"
        className="text-ink-3 mt-1 flex justify-between pl-8 text-xs"
      >
        <span>{label(series[0] ?? first)}</span>
        <span>{label(series.at(-1) ?? last)}</span>
      </div>
      <p className="text-ink-2 mt-3 text-sm" id={descriptionId}>
        {description}
      </p>
      <SmallSampleNotice nonEmpty={points.length} unit={unit} />

      <details className="data-details">
        <summary>Ver os dados em tabela</summary>
        <table>
          <caption className="sr-only">
            Taxa de erros por {unit === "week" ? "semana" : "dia"}
          </caption>
          <thead>
            <tr>
              <th scope="col">{unit === "week" ? "Semana" : "Dia"}</th>
              <th scope="col">Erros por 100 palavras</th>
              <th scope="col">Avaliações</th>
            </tr>
          </thead>
          <tbody>
            {series.map((bucket) => (
              <tr key={bucket.from}>
                <th scope="row">{label(bucket)}</th>
                {bucket.findingRate === null ? (
                  <td className="text-ink-3" colSpan={2}>
                    Sem avaliações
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
