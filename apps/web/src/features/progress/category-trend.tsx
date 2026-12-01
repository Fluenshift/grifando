// Error Categories over time (PC-03, PC-06, PC-07): one row per category with Findings in the
// period, each a strip of bars, one per day or week, on one shared scale. A category is told apart
// by its row and its name, never by color, and the row whose evidence is open by a frame and by
// aria-current (#392). Self-contained, so the redesign (#333) can move it.
import { ERROR_CATEGORIES } from "@grifando/contract";
import type {
  ErrorCategory,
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
  isNonEmpty,
} from "./series-parts";

// Each bucket's slot in the strip's view box, and the strip's height in the same units.
const SLOT = 10;
const HEIGHT = 32;

const countIn = (bucket: ProgressBucket, category: ErrorCategory) =>
  bucket.categoryDistributions.find((entry) => entry.category === category)
    ?.findingCount ?? 0;

export const CategoryTrend = ({
  period,
  selectedCategory,
  series,
  textKind,
}: {
  readonly period: ProgressPeriod;
  /** The Error Category whose evidence is open, as the route's search names it. */
  readonly selectedCategory: ErrorCategory | undefined;
  readonly series: ProgressSeries;
  readonly textKind: TextKind | undefined;
}) => {
  const descriptionId = useId();
  const unit = bucketUnit(period);
  const nonEmpty = series.filter(isNonEmpty).length;
  // Most Findings first, then in the rubric's order, as the period's distribution reads.
  const rows = ERROR_CATEGORIES.map((category) => ({
    category,
    total: series.reduce((sum, bucket) => sum + countIn(bucket, category), 0),
  }))
    .filter(({ total }) => total > 0)
    .toSorted((left, right) => right.total - left.total);
  if (rows.length === 0) {
    return null;
  }
  const highest = Math.max(
    ...series.flatMap((bucket) =>
      bucket.categoryDistributions.map(({ findingCount }) => findingCount)
    )
  );
  const [first] = series;
  const last = series.at(-1);

  return (
    <figure
      aria-describedby={descriptionId}
      aria-label="Error categories over time"
      className="border-b p-4 sm:p-6"
    >
      <figcaption>
        <h2 className="text-base font-semibold">Error categories over time</h2>
        <p className="text-muted-foreground mt-1 text-sm" id={descriptionId}>
          {rows.length === 1
            ? "1 Error Category has findings."
            : `${rows.length} Error Categories have findings.`}{" "}
          {nonEmpty} of {countLabel(series.length, unit, `${unit}s`)}{" "}
          {nonEmpty === 1 ? "has" : "have"} evaluations.
        </p>
      </figcaption>
      <SmallSampleNotice nonEmpty={nonEmpty} unit={unit} />

      <ul aria-label="Error categories" className="mt-4 space-y-2">
        {rows.map(({ category, total }) => (
          <li
            className="relative grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-end gap-3"
            data-category={category}
            key={category}
          >
            {category === selectedCategory ? (
              <span
                aria-hidden="true"
                className="border-foreground pointer-events-none absolute -inset-1 rounded-lg border-2"
                data-selection-mark=""
              />
            ) : null}
            <Link
              // The value the router itself writes on a link to the current address.
              aria-current={category === selectedCategory ? "page" : undefined}
              aria-label={`${category}: ${countLabel(total, "finding", "findings")}`}
              className="focus-visible:ring-ring min-w-0 rounded-md text-sm leading-tight underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
              search={{ category, insight: "category", period, textKind }}
              to="/progress"
            >
              <span className="block truncate font-medium">{category}</span>
              <span className="text-muted-foreground block text-xs">
                {countLabel(total, "finding", "findings")}
              </span>
            </Link>
            <svg
              aria-hidden="true"
              className="text-foreground/70 border-foreground/20 h-8 w-full border-b"
              preserveAspectRatio="none"
              viewBox={`0 0 ${series.length * SLOT} ${HEIGHT}`}
            >
              {series.map((bucket, index) => {
                if (!isNonEmpty(bucket)) {
                  return null;
                }
                const count = countIn(bucket, category);
                const x = index * SLOT + SLOT * 0.2;
                // A day with Evaluations but none of these Findings gets a baseline mark, so it
                // reads apart from a day with no Evaluations at all (PC-02).
                if (count === 0) {
                  return (
                    <rect
                      className="text-foreground/30"
                      data-category-zero=""
                      fill="currentColor"
                      height="2"
                      key={bucket.from}
                      width={SLOT * 0.6}
                      x={x}
                      y={HEIGHT - 2}
                    />
                  );
                }
                const height = Math.max(4, (count / highest) * HEIGHT);
                return (
                  <rect
                    data-category-bar=""
                    fill="currentColor"
                    height={height}
                    key={bucket.from}
                    width={SLOT * 0.6}
                    x={x}
                    y={HEIGHT - height}
                  />
                );
              })}
            </svg>
          </li>
        ))}
      </ul>
      {first === undefined || last === undefined ? null : (
        <div
          aria-hidden="true"
          className="text-muted-foreground mt-1 grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-3 text-xs"
        >
          <span>Tallest bar: {highest}</span>
          <span className="flex justify-between">
            <span>{bucketLabel(unit, first)}</span>
            <span>{bucketLabel(unit, last)}</span>
          </span>
        </div>
      )}

      <details className="mt-4 text-sm">
        <summary className="text-muted-foreground cursor-pointer">
          Show the numbers
        </summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <caption className="sr-only">Findings by Error Category</caption>
          <thead className="text-muted-foreground text-xs">
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Findings</th>
              <th scope="col">
                {unit === "week" ? "Weeks" : "Days"} with findings
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ category, total }) => (
              <tr className="border-t align-top" key={category}>
                <th className="py-1 font-normal" scope="row">
                  {category}
                </th>
                <td>{total}</td>
                <td>
                  {series
                    .filter((bucket) => countIn(bucket, category) > 0)
                    .map(
                      (bucket) =>
                        `${bucketLabel(unit, bucket)}: ${countIn(bucket, category)}`
                    )
                    .join(" · ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
};
