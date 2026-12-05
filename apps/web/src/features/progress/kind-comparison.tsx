// Finding Rate by Text Kind (PC-06, PC-08): one highlighter bar per kind for the period, labeled
// with its rate and evaluation count. `byKind` ignores the Text Kind filter, so this chart does
// not change with it.
import type { ProgressSummary } from "@grifando/contract";
import { useId } from "react";

import { TEXT_KIND_WORDS } from "../../words";
import { countLabel, formatRate } from "./series-parts";

// A kind with fewer Evaluations than this is marked, so its rate reads as tentative.
const FEW_EVALUATIONS = 3;

export const KindComparison = ({
  byKind,
}: {
  readonly byKind: ProgressSummary["byKind"];
}) => {
  const headingId = useId();
  const highest = Math.max(
    0,
    ...byKind.map(({ findingRate }) => findingRate ?? 0)
  );
  if (byKind.every(({ evaluationCount }) => evaluationCount === 0)) {
    return null;
  }

  return (
    <figure aria-labelledby={headingId}>
      <figcaption>
        <h2 className="text-heading-sm" id={headingId}>
          Por tipo de texto
        </h2>
        <p className="text-ink-3 mt-1 mb-3 text-sm">
          Erros por 100 palavras no período, em todos os tipos de texto,
          qualquer que seja o filtro.
        </p>
      </figcaption>

      <ul aria-label="Tipos de texto" className="grid gap-3">
        {byKind.map(({ evaluationCount, findingRate, textKind }) => (
          <li
            className="grid grid-cols-[6.5rem_minmax(0,1fr)_2.5rem] items-center gap-x-3 text-sm"
            key={textKind}
          >
            <span className="font-semibold">{TEXT_KIND_WORDS[textKind]}</span>
            {findingRate === null ? (
              <em className="text-ink-3 col-span-2 text-xs not-italic">
                sem avaliações
              </em>
            ) : (
              <>
                <span aria-hidden="true" className="block h-4">
                  <span
                    className="kind-bar block h-full"
                    data-kind-bar=""
                    style={{
                      width: `${highest === 0 ? 0 : (findingRate / highest) * 100}%`,
                    }}
                  />
                </span>
                <b className="text-right font-semibold tabular-nums">
                  {formatRate(findingRate)}
                </b>
                <em className="text-ink-3 col-start-2 col-end-4 text-xs not-italic">
                  {countLabel(evaluationCount, "avaliação", "avaliações")}
                  {evaluationCount < FEW_EVALUATIONS ? " · poucos dados" : null}
                </em>
              </>
            )}
          </li>
        ))}
      </ul>

      <details className="data-details">
        <summary>Ver os dados em tabela</summary>
        <table>
          <caption className="sr-only">Taxa de erros por tipo de texto</caption>
          <thead>
            <tr>
              <th scope="col">Tipo de texto</th>
              <th scope="col">Erros por 100 palavras</th>
              <th scope="col">Avaliações</th>
            </tr>
          </thead>
          <tbody>
            {byKind.map(({ evaluationCount, findingRate, textKind }) => (
              <tr key={textKind}>
                <th scope="row">{TEXT_KIND_WORDS[textKind]}</th>
                {findingRate === null ? (
                  <td className="text-ink-3" colSpan={2}>
                    Sem avaliações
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
