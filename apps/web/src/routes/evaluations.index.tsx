// History as an index page of the notebook (docs/adr/0054, decision 2.3): one ruled line per
// Evaluation, in Portuguese (docs/adr/0048). Ported from PE apps/web/src/routes/evaluations.index.tsx.
import { TEXT_KINDS } from "@grifando/contract";
import type { EvaluationSummary, TextKind } from "@grifando/contract";
import { buttonVariants } from "@grifando/ui/components/button";
import { Link, createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useState } from "react";

import { PenChoice } from "../components/notebook/pen-choice";
import { Page } from "../components/notebook/spread";
import { PROFICIENCY_BAND_WORDS, TEXT_KIND_WORDS } from "../words";

const routeApi = getRouteApi("/evaluations/");

type KindFilter = TextKind | "all";

const formatEvaluationDate = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(value));

const rateFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 1,
});

/** Findings per 100 evaluated English words, as Progress writes it. */
const formatRate = ({
  evaluatedEnglishWordCount,
  findingCount,
}: EvaluationSummary) => {
  const rate = (findingCount / evaluatedEnglishWordCount) * 100;
  return rate > 0 && rate < 0.1 ? "<0,1" : rateFormatter.format(rate);
};

/** A Text Kind's word; English ones (Prompt, Issue, Pull request) say so. */
const KindWord = ({ kind }: { readonly kind: TextKind }) =>
  kind === "other" ? (
    TEXT_KIND_WORDS[kind]
  ) : (
    <span lang="en">{TEXT_KIND_WORDS[kind]}</span>
  );

const KIND_OPTIONS = [
  { label: "Todos", value: "all" as const },
  ...TEXT_KINDS.map((kind) => ({
    label: <KindWord kind={kind} />,
    value: kind,
  })),
];

const countWords = (count: number) =>
  `${count} ${count === 1 ? "avaliação" : "avaliações"}`;

// The wide row is one ruled line; narrower, its parts stack and each detail keeps its label.
const ROW_GRID =
  "min-[1100px]:grid-cols-[9rem_minmax(0,1fr)_10rem_7rem_13rem] min-[1100px]:items-baseline min-[1100px]:gap-x-6";
const DETAIL = "flex items-baseline justify-between gap-4 min-[1100px]:block";
const DETAIL_LABEL = "text-ink-3 text-xs min-[1100px]:sr-only";

const EvaluationLine = ({ evaluation }: { evaluation: EvaluationSummary }) => (
  <li className="border-ruled-line border-b">
    <Link
      className={`focus-visible:ring-ring hover:bg-highlighter/15 grid gap-1 px-2 py-3.5 outline-none focus-visible:ring-2 ${ROW_GRID}`}
      params={{ evaluationId: evaluation.id }}
      to="/evaluations/$evaluationId"
    >
      <h3 className="text-ink text-[15px] leading-6 font-medium break-words min-[1100px]:col-start-2 min-[1100px]:row-start-1">
        {evaluation.summary}
      </h3>
      <time
        className="text-ink-3 text-xs min-[1100px]:col-start-3 min-[1100px]:row-start-1"
        dateTime={evaluation.evaluatedAt}
      >
        {formatEvaluationDate(evaluation.evaluatedAt)}
      </time>
      <dl className="contents">
        <div
          className={`${DETAIL} min-[1100px]:col-start-1 min-[1100px]:row-start-1`}
        >
          <dt className={DETAIL_LABEL}>Tipo de texto</dt>
          <dd className="text-ink-2 text-sm">
            <KindWord kind={evaluation.textKind} />
          </dd>
        </div>
        <div
          className={`${DETAIL} min-[1100px]:col-start-4 min-[1100px]:row-start-1`}
        >
          <dt className={DETAIL_LABEL}>Nota</dt>
          <dd className="m-0">
            <span className="sr-only">{`Nota ${evaluation.score} de 100, faixa ${PROFICIENCY_BAND_WORDS[evaluation.band]}`}</span>
            <span
              aria-hidden="true"
              className="font-pen text-pen text-[26px] leading-none font-bold"
            >
              {evaluation.score}
            </span>
          </dd>
        </div>
        <div
          className={`${DETAIL} min-[1100px]:col-start-5 min-[1100px]:row-start-1`}
        >
          <dt className={DETAIL_LABEL}>Taxa de erros</dt>
          <dd className="text-ink-2 text-sm">
            {evaluation.evaluatedEnglishWordCount === 0 ? (
              "–"
            ) : (
              <>
                <span className="font-semibold tabular-nums">
                  {formatRate(evaluation)}
                </span>{" "}
                <span className="text-ink-3 text-xs">
                  erros por 100 palavras
                </span>
              </>
            )}
          </dd>
        </div>
      </dl>
    </Link>
  </li>
);

const HistoryPage = () => {
  const evaluations = routeApi.useLoaderData();
  const [kind, setKind] = useState<KindFilter>("all");
  const shown =
    kind === "all"
      ? evaluations
      : evaluations.filter((evaluation) => evaluation.textKind === kind);

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-8">
      <Page side="left">
        <header className="mb-4 flex flex-col gap-4 min-[1100px]:flex-row min-[1100px]:items-end min-[1100px]:justify-between">
          <div className="space-y-1">
            <h1 className="text-heading text-ink">Histórico</h1>
            <p className="text-ink-3 text-sm">
              Suas avaliações, da mais recente para a mais antiga.
            </p>
          </div>
          <Link className={buttonVariants({ className: "rounded-lg" })} to="/">
            Novo texto
          </Link>
        </header>

        {evaluations.length === 0 ? (
          <section aria-labelledby="history-empty-heading" className="py-10">
            <h2 className="text-heading-sm text-ink" id="history-empty-heading">
              Nenhuma avaliação ainda.
            </h2>
            <p className="text-ink-3 mt-2 mb-5 text-sm">
              Avalie um texto para começar o seu histórico.
            </p>
            <Link
              className={buttonVariants({ className: "rounded-lg" })}
              to="/"
            >
              Escrever um texto
            </Link>
          </section>
        ) : (
          <section aria-labelledby="history-list-heading">
            <div className="border-ruled-line flex flex-wrap items-center justify-between gap-3 border-b pb-2">
              <h2 className="eyebrow" id="history-list-heading">
                Avaliações
              </h2>
              <PenChoice<KindFilter>
                label="Tipo de texto"
                name="history-text-kind"
                onChange={setKind}
                options={KIND_OPTIONS}
                value={kind}
              />
              <p className="text-ink-3 text-sm">{countWords(shown.length)}</p>
            </div>
            {shown.length === 0 ? (
              <p className="text-ink-3 py-8 text-sm">
                Nenhuma avaliação deste tipo de texto.
              </p>
            ) : (
              <ol aria-label="Avaliações">
                {shown.map((evaluation) => (
                  <EvaluationLine evaluation={evaluation} key={evaluation.id} />
                ))}
              </ol>
            )}
          </section>
        )}
      </Page>
    </main>
  );
};

export const Route = createFileRoute("/evaluations/")({
  component: HistoryPage,
  loader: ({ context }) => context.evaluationClient.listEvaluations(),
});
