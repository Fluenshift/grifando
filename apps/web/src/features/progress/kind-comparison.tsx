// Finding Rate by Text Kind (PC-06, PC-08): one horizontal bar per kind for the period, labeled
// with its rate and evaluation count. `byKind` ignores the Text Kind filter, so this chart does
// not change with it. Self-contained, so the redesign (#333) can move it.
import type { ProgressSummary } from "@grifando/contract";

import { TEXT_KIND_LABELS } from "../evaluations/text-kinds";
import { countLabel, formatRate } from "./series-parts";

// A kind with fewer Evaluations than this is marked, so its rate reads as tentative.
const FEW_EVALUATIONS = 3;

export const KindComparison = ({
  byKind,
}: {
  readonly byKind: ProgressSummary["byKind"];
}) => {
  const highest = Math.max(
    0,
    ...byKind.map(({ findingRate }) => findingRate ?? 0)
  );
  if (byKind.every(({ evaluationCount }) => evaluationCount === 0)) {
    return null;
  }

  return (
    <figure
      aria-label="Finding rate by Text Kind"
      className="border-b p-4 sm:p-6"
    >
      <figcaption>
        <h2 className="text-base font-semibold">Finding rate by Text Kind</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Findings per 100 English words in this period, for every Text Kind
          whatever the filter.
        </p>
      </figcaption>

      <ul aria-label="Text Kinds" className="mt-4 space-y-3">
        {byKind.map(({ evaluationCount, findingRate, textKind }) => (
          <li
            className="grid items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]"
            key={textKind}
          >
            <span className="truncate text-sm font-medium">
              {TEXT_KIND_LABELS[textKind]}
            </span>
            {findingRate === null ? (
              <span className="text-muted-foreground border-foreground/20 justify-self-start rounded-sm border border-dashed px-2 text-xs leading-5">
                No evaluations
              </span>
            ) : (
              <span className="grid min-w-0 items-center gap-x-3 gap-y-1 lg:grid-cols-[minmax(0,1fr)_16rem]">
                <span
                  aria-hidden="true"
                  className="bg-muted block h-3 overflow-hidden rounded-sm"
                >
                  <span
                    className="bg-foreground/70 block h-full rounded-sm"
                    data-kind-bar=""
                    style={{
                      width: `${highest === 0 ? 0 : (findingRate / highest) * 100}%`,
                    }}
                  />
                </span>
                <span className="text-xs tabular-nums">
                  {formatRate(findingRate)} per 100 words ·{" "}
                  {countLabel(evaluationCount, "evaluation", "evaluations")}
                  {evaluationCount < FEW_EVALUATIONS ? (
                    <span className="text-muted-foreground">
                      {" "}
                      · few evaluations
                    </span>
                  ) : null}
                </span>
              </span>
            )}
          </li>
        ))}
      </ul>

      <details className="mt-4 text-sm">
        <summary className="text-muted-foreground cursor-pointer">
          Show the numbers
        </summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <caption className="sr-only">Finding rate by Text Kind</caption>
          <thead className="text-muted-foreground text-xs">
            <tr>
              <th scope="col">Text Kind</th>
              <th scope="col">Findings per 100 words</th>
              <th scope="col">Evaluations</th>
            </tr>
          </thead>
          <tbody>
            {byKind.map(({ evaluationCount, findingRate, textKind }) => (
              <tr className="border-t" key={textKind}>
                <th className="py-1 font-normal" scope="row">
                  {TEXT_KIND_LABELS[textKind]}
                </th>
                {findingRate === null ? (
                  <td className="text-muted-foreground" colSpan={2}>
                    No evaluations
                  </td>
                ) : (
                  <>
                    <td>{formatRate(findingRate)}</td>
                    <td>{evaluationCount}</td>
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
