// The category-by-day table (PC-03, PC-06, PC-07, #403): one row per Error Category with Findings
// in the period, one square per day or week, the highlighter stronger where there were more
// Findings and the buckets without an Evaluation hatched (docs/adr/0054, decision 2.2). It is a
// real table, so screen readers read each square by its category and its day. The row whose
// evidence is open is marked by a frame and by aria-current (#392).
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
import type { CSSProperties } from "react";

import { ERROR_CATEGORY_WORDS } from "../../words";
import {
  SmallSampleNotice,
  bucketLabel,
  bucketUnit,
  countLabel,
  coverageSentence,
  isNonEmpty,
} from "./series-parts";

const countIn = (bucket: ProgressBucket, category: ErrorCategory) =>
  bucket.categoryDistributions.find((entry) => entry.category === category)
    ?.findingCount ?? 0;

// A column's visible head: the day of the month, or a week's Monday as day/month.
const columnHead = (period: ProgressPeriod, bucket: ProgressBucket) => {
  const [, month, day] = bucket.startDate.split("-").map(Number);
  return period === "all" ? `${day}/${month}` : `${day}`;
};

export const CategoryByDay = ({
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
  const headingId = useId();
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
  const [first] = series;
  const last = series.at(-1);
  if (rows.length === 0 || first === undefined || last === undefined) {
    return null;
  }
  const highest = Math.max(
    ...series.flatMap((bucket) =>
      bucket.categoryDistributions.map(({ findingCount }) => findingCount)
    )
  );
  const label = (bucket: ProgressBucket) => bucketLabel(unit, bucket);

  return (
    <section aria-describedby={descriptionId} aria-labelledby={headingId}>
      <h2 className="text-heading-sm" id={headingId}>
        Categorias de erro por {unit === "week" ? "semana" : "dia"}
      </h2>
      <p className="text-ink-3 mt-1 mb-3 text-sm">
        {unit === "week"
          ? "Cada quadrado é uma semana: quanto mais forte o marca-texto, mais erros. As semanas sem avaliação ficam hachuradas."
          : "Cada quadrado é um dia: quanto mais forte o marca-texto, mais erros. Os dias sem avaliação ficam hachurados."}
      </p>

      {/* contain: its min-width stays inside the scroller instead of widening the page; relative:
          so do the squares' screen-reader words, which are absolute. */}
      <div className="graph-paper relative overflow-x-auto p-2.5 [contain:inline-size]">
        <table
          className="category-days"
          // Squares at least 26 pixels wide; a narrow screen scrolls the table instead.
          style={{ minWidth: 204 + series.length * 26 }}
        >
          <caption className="sr-only">
            Erros por categoria em cada {unit === "week" ? "semana" : "dia"}, de{" "}
            {label(first)} a {label(last)}
          </caption>
          <thead>
            <tr>
              <th scope="col">Categoria</th>
              {series.map((bucket, index) => (
                <th
                  aria-label={label(bucket)}
                  data-gap={isNonEmpty(bucket) ? undefined : ""}
                  data-today={index === series.length - 1 ? "" : undefined}
                  key={bucket.from}
                  scope="col"
                  title={label(bucket)}
                >
                  {columnHead(period, bucket)}
                </th>
              ))}
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ category, total }) => (
              <tr key={category}>
                <th scope="row">
                  {category === selectedCategory ? (
                    <span
                      aria-hidden="true"
                      className="border-pen pointer-events-none absolute inset-0.5 rounded-sm border-2"
                      data-selection-mark=""
                    />
                  ) : null}
                  <Link
                    // The value the router itself writes on a link to the current address.
                    aria-current={
                      category === selectedCategory ? "page" : undefined
                    }
                    aria-label={`${ERROR_CATEGORY_WORDS[category]}: ${countLabel(total, "erro", "erros")}`}
                    className="text-ink hover:underline"
                    search={{ category, insight: "category", period, textKind }}
                    to="/progress"
                  >
                    {ERROR_CATEGORY_WORDS[category]}
                  </Link>
                </th>
                {series.map((bucket) => {
                  if (!isNonEmpty(bucket)) {
                    return (
                      <td data-gap="" key={bucket.from}>
                        <span className="sr-only">sem avaliação</span>
                      </td>
                    );
                  }
                  const count = countIn(bucket, category);
                  return (
                    <td
                      data-zero={count === 0 ? "" : undefined}
                      key={bucket.from}
                      style={{ "--strength": count / highest } as CSSProperties}
                      title={`${label(bucket)}: ${countLabel(count, "erro", "erros")}`}
                    >
                      {count}
                    </td>
                  );
                })}
                <td>{total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-ink-2 mt-3 text-sm" id={descriptionId}>
        Erros em {countLabel(rows.length, "categoria", "categorias")}.{" "}
        {coverageSentence(nonEmpty, series.length, unit)}
      </p>
      <SmallSampleNotice nonEmpty={nonEmpty} unit={unit} />
    </section>
  );
};
