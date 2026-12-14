// The Caderno de erros, the Mistake Notebook, in Caderno grifado (docs/adr/0054, #406): the
// patterns on the left page, each its example corrected in pen and how often it came back, and the
// most common Mistake Categories on the right page. No Mastery Level and no Recall on screen (ADR
// 0054, decision 6). In Portuguese (docs/adr/0048). Ported from Grifando src/app/mistakes/page.tsx
// (74dbb9f): the notebook comes from the server, and the page applies `window` and `origin` from
// its own URL (docs/adr/0025). Its search, which ADR 0020 keeps from Grifando's SPEC and Grifando
// never built, narrows the patterns in the page and never enters the URL (docs/adr/0008, #276).
import type {
  CategoryBreakdownEntry,
  NotebookPattern,
} from "@grifando/contract";
import { Link, createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useId, useState } from "react";

import { BUTTON } from "../components/notebook/buttons";
import { Page, Spread } from "../components/notebook/spread";
import { PatternItem } from "../features/academy/treino-notebook";
import { countLabel } from "../features/progress/series-parts";
import { MISTAKE_CATEGORY_WORDS } from "../words";

interface MistakesSearch {
  readonly origin?: "pt";
  readonly window?: "30d";
}

const routeApi = getRouteApi("/mistakes");

const percentFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 1,
});

const patternsWord = (count: number) => countLabel(count, "padrão", "padrões");

// The search of a /mistakes link, keeping the other filter when one is toggled.
const mistakesSearch = (filters: {
  readonly l1TransferOnly: boolean;
  readonly last30Days: boolean;
}): MistakesSearch => ({
  ...(filters.last30Days ? { window: "30d" } : {}),
  ...(filters.l1TransferOnly ? { origin: "pt" } : {}),
});

// The patterns whose example or Mistake Category contains the query, whatever its case.
const matching = (
  patterns: readonly NotebookPattern[],
  query: string
): readonly NotebookPattern[] => {
  const needle = query.trim().toLocaleLowerCase("pt-BR");
  return needle === ""
    ? patterns
    : patterns.filter((pattern) =>
        [
          pattern.exampleOriginal,
          pattern.exampleCorrection,
          MISTAKE_CATEGORY_WORDS[pattern.category],
        ].some((text) => text.toLocaleLowerCase("pt-BR").includes(needle))
      );
};

// A filter as a link of the page's URL: the pen underlines the one in force.
const FilterLink = ({
  active,
  children,
  search,
}: {
  readonly active: boolean;
  readonly children: string;
  readonly search: MistakesSearch;
}) => (
  <Link
    aria-current={active ? "page" : undefined}
    className="text-ink-2 hover:text-ink aria-[current=page]:border-pen aria-[current=page]:text-ink border-b-2 border-transparent pb-1 text-sm no-underline aria-[current=page]:font-semibold"
    search={search}
    to="/mistakes"
  >
    {children}
  </Link>
);

const PatternsPage = ({
  isL1TransferOnly,
  isLast30Days,
  patterns,
}: {
  readonly isL1TransferOnly: boolean;
  readonly isLast30Days: boolean;
  readonly patterns: readonly NotebookPattern[];
}) => {
  const headingId = useId();
  const listId = useId();
  const searchId = useId();
  const [query, setQuery] = useState("");
  const shown = matching(patterns, query);
  const dueCount = patterns.filter((pattern) => pattern.due).length;

  return (
    <Page aria-labelledby={headingId} className="min-w-0" side="left">
      <p className="eyebrow">Treino</p>
      <h1 className="text-heading text-ink mt-1" id={headingId}>
        Caderno de erros
      </h1>
      <p className="text-ink-3 mt-1 max-w-[60ch] text-sm">
        Os padrões de erro dos seus textos. O mesmo erro, quantas vezes você o
        cometer, aparece aqui uma vez.
      </p>
      {dueCount > 0 ? (
        // Practice sets start with the patterns most due (selectPatternsForPractice).
        <div className="border-ink-3 mt-5 flex flex-wrap items-center justify-between gap-4 rounded-md border border-dashed px-5 py-4">
          <p className="text-ink m-0 text-[15px]">
            {`${patternsWord(dueCount)} para revisar hoje.`}
          </p>
          <Link className={BUTTON} to="/exercises">
            Treinar agora
          </Link>
        </div>
      ) : null}

      <div className="border-rule mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b pb-2">
        <div className="flex items-baseline gap-3">
          <h2 className="eyebrow m-0" id={listId}>
            Padrões
          </h2>
          <span className="text-ink-3 text-xs">
            {patternsWord(shown.length)}
          </span>
        </div>
        <nav aria-label="Origem" className="flex gap-5">
          <FilterLink
            active={!isL1TransferOnly}
            search={mistakesSearch({
              l1TransferOnly: false,
              last30Days: isLast30Days,
            })}
          >
            Todos os padrões
          </FilterLink>
          <FilterLink
            active={isL1TransferOnly}
            search={mistakesSearch({
              l1TransferOnly: true,
              last30Days: isLast30Days,
            })}
          >
            Vem do português
          </FilterLink>
        </nav>
      </div>

      {patterns.length === 0 && isL1TransferOnly ? (
        <p className="text-ink-2 mt-4 text-sm">
          Nenhum padrão vem do português ainda.
        </p>
      ) : null}
      {patterns.length === 0 && !isL1TransferOnly ? (
        <div className="mt-4">
          <p className="text-ink-2 m-0 text-sm">
            Nenhum erro anotado ainda. Avalie um texto para começar o caderno.
          </p>
          <Link className={`${BUTTON} mt-4`} to="/">
            Escrever um texto
          </Link>
        </div>
      ) : null}
      {patterns.length === 0 ? null : (
        <div className="mt-4">
          <label className="sr-only" htmlFor={searchId}>
            Buscar padrões
          </label>
          <input
            className="border-rule bg-paper text-ink placeholder:text-ink-3 focus-visible:outline-pen-blue w-full rounded-md border px-3 py-2 text-sm focus-visible:outline-2"
            id={searchId}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            placeholder="Buscar por exemplo ou categoria"
            type="search"
            value={query}
          />
        </div>
      )}
      {patterns.length > 0 && shown.length === 0 ? (
        <p className="text-ink-2 mt-4 text-sm">
          Nenhum padrão corresponde à busca.
        </p>
      ) : null}
      {shown.length === 0 ? null : (
        <ul aria-labelledby={listId} className="mt-2 list-none p-0">
          {shown.map((pattern) => (
            <PatternItem key={pattern.id} pattern={pattern} />
          ))}
        </ul>
      )}
    </Page>
  );
};

const MostCommonPage = ({
  breakdown,
  isL1TransferOnly,
  isLast30Days,
}: {
  readonly breakdown: readonly CategoryBreakdownEntry[];
  readonly isL1TransferOnly: boolean;
  readonly isLast30Days: boolean;
}) => {
  const headingId = useId();

  return (
    <Page aria-labelledby={headingId} className="min-w-0" side="right">
      <p className="eyebrow">Caderno de erros</p>
      <h2 className="text-heading text-ink mt-1" id={headingId}>
        Mais comuns
      </h2>
      <nav aria-label="Período" className="mt-4 flex gap-5">
        <FilterLink
          active={!isLast30Days}
          search={mistakesSearch({
            l1TransferOnly: isL1TransferOnly,
            last30Days: false,
          })}
        >
          Sempre
        </FilterLink>
        <FilterLink
          active={isLast30Days}
          search={mistakesSearch({
            l1TransferOnly: isL1TransferOnly,
            last30Days: true,
          })}
        >
          Últimos 30 dias
        </FilterLink>
      </nav>
      {breakdown.length === 0 ? (
        <p className="text-ink-2 mt-4 text-sm">
          {isLast30Days
            ? "Nenhum erro nos últimos 30 dias."
            : "Nenhum erro anotado ainda."}
        </p>
      ) : (
        <ul className="mt-3 list-none p-0">
          {breakdown.map((entry) => (
            <li className="border-rule border-b py-3" key={entry.category}>
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-ink text-[15px]">
                  {MISTAKE_CATEGORY_WORDS[entry.category]}
                </span>
                <span className="text-ink-2 text-sm tabular-nums">
                  {`${percentFormatter.format(entry.percentage)}%`}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="bg-rule mt-2 h-1.5 w-full rounded-full"
              >
                <div
                  className="bg-pen h-full rounded-full"
                  style={{ width: `${entry.percentage}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
};

const MistakesPage = () => {
  const notebook = routeApi.useLoaderData();
  const search = routeApi.useSearch();
  const isLast30Days = search.window === "30d";
  const isL1TransferOnly = search.origin === "pt";

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-7">
      <Spread
        left={
          <PatternsPage
            isL1TransferOnly={isL1TransferOnly}
            isLast30Days={isLast30Days}
            patterns={
              isL1TransferOnly
                ? notebook.patterns.filter((pattern) => pattern.l1Transfer)
                : notebook.patterns
            }
          />
        }
        right={
          <MostCommonPage
            breakdown={
              isLast30Days
                ? notebook.breakdown.last30Days
                : notebook.breakdown.allTime
            }
            isL1TransferOnly={isL1TransferOnly}
            isLast30Days={isLast30Days}
          />
        }
      />
    </main>
  );
};

export const Route = createFileRoute("/mistakes")({
  validateSearch: (search: Record<string, unknown>): MistakesSearch => ({
    ...(search["window"] === "30d" ? { window: "30d" } : {}),
    ...(search["origin"] === "pt" ? { origin: "pt" } : {}),
  }),
  loader: ({ context }) => context.academyClient.getMistakeNotebook(),
  component: MistakesPage,
  preloadStaleTime: 0,
});
