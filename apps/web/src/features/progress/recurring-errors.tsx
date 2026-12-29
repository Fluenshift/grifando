// "Erros que mais voltam" on Progresso (#495): one highlighter bar per Error Category, as long as
// the share of the days or weeks with texts in which it came back, with where it is going in words
// and the way to its Exercises.
import { mistakeCategoriesOf } from "@grifando/contract";
import type { ProgressPeriod, ProgressSeries } from "@grifando/contract";
import { Link } from "@tanstack/react-router";
import { useId } from "react";

import { ERROR_CATEGORY_WORDS } from "../../words";
import { recurringErrors } from "./recurrence";
import type { Direction } from "./recurrence";
import { UNIT_WORDS, bucketUnit, countLabel, isNonEmpty } from "./series-parts";

const DIRECTION_WORDS: Readonly<Record<Direction, string>> = {
  gone: "sumiu na segunda metade do período",
  less: "caindo",
  more: "subindo",
  steady: "estável",
};

export const RecurringErrors = ({
  period,
  series,
}: {
  readonly period: ProgressPeriod;
  readonly series: ProgressSeries;
}) => {
  const headingId = useId();
  const rows = recurringErrors(series);
  const written = series.filter(isNonEmpty).length;
  const { one, other } = UNIT_WORDS[bucketUnit(period)];
  if (rows.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby={headingId}>
      <h2 className="text-heading-sm" id={headingId}>
        Erros que mais voltam
      </h2>
      <p className="text-ink-3 mt-1 mb-4 max-w-[70ch] text-sm">
        {`${one === "semana" ? "Em quantas das semanas" : "Em quantos dos dias"} com textos cada tipo de erro apareceu. Treinar abre os exercícios dele.`}
      </p>
      <ul className="m-0 grid list-none gap-4 p-0">
        {rows.map(({ category, direction, present }) => (
          <li
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 text-sm min-[700px]:grid-cols-[11rem_minmax(0,1fr)_4.5rem]"
            key={category}
          >
            <span className="font-semibold">
              {ERROR_CATEGORY_WORDS[category]}
            </span>
            <span
              aria-hidden="true"
              className="col-span-2 row-start-2 block h-4 min-[700px]:col-span-1 min-[700px]:col-start-2 min-[700px]:row-start-1"
            >
              <span
                className="kind-bar block h-full"
                style={{ width: `${(present / written) * 100}%` }}
              />
            </span>
            <span className="col-start-2 row-start-1 text-right min-[700px]:col-start-3">
              {mistakeCategoriesOf(category).length === 0 ? null : (
                <Link
                  aria-label={`Treinar: ${ERROR_CATEGORY_WORDS[category]}`}
                  className="text-pen text-[13px] font-semibold underline underline-offset-3"
                  search={{ category }}
                  to="/exercises"
                >
                  Treinar
                </Link>
              )}
            </span>
            <span className="text-ink-3 col-span-2 text-xs min-[700px]:col-span-1 min-[700px]:col-start-2">
              {`${present} de ${countLabel(written, one, other)}`}
              {direction === null ? null : ` · ${DIRECTION_WORDS[direction]}`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};
