// The Progress page: what the retained Evaluations of a period show, and the evidence behind
// each insight, on one wide sheet with the red margin line (docs/adr/0054, decision 2.2; #403).
// Ported from PE apps/web/src/routes/progress.tsx (5e831bb).
import {
  ERROR_CATEGORIES,
  ProgressEvidenceSelection as ProgressEvidenceSelectionSchema,
  TEXT_KINDS,
} from "@grifando/contract";
import type {
  ErrorCategory,
  ProgressEvidence,
  ProgressEvidenceSelection,
  ProgressPeriod,
  ProgressSegment,
  ProgressSummary,
  TextKind,
} from "@grifando/contract";
import { Link, createFileRoute, getRouteApi } from "@tanstack/react-router";
import { Option, Schema } from "effect";
import type { ReactNode } from "react";

import { isTextKind } from "../features/evaluations/text-kinds";
import { CategoryByDay } from "../features/progress/category-by-day";
import { FindingRateTrend } from "../features/progress/finding-rate-trend";
import { KindComparison } from "../features/progress/kind-comparison";
import { RecurringErrors } from "../features/progress/recurring-errors";
import {
  countLabel,
  formatNumber,
  formatRate,
  isNonEmpty,
  shortDay,
} from "../features/progress/series-parts";
import { WeeklyNoteSection } from "../features/progress/weekly-note-section";
import {
  ERROR_CATEGORY_WORDS,
  FINDING_SEVERITY_WORDS,
  PROFICIENCY_BAND_WORDS,
  TEXT_KIND_WORDS,
} from "../words";

/** A Correction selected on Progress. Its text stays out of the URL (docs/adr/0008). */
interface ProgressCorrection {
  readonly correction: string;
  readonly originalText: string;
}

declare module "@tanstack/react-router" {
  interface HistoryState {
    readonly progressCorrection?: ProgressCorrection;
  }
}

const routeApi = getRouteApi("/progress");

const PERIODS = ["7-days", "30-days", "all"] as const;

const PERIOD_LABELS: Record<ProgressPeriod, string> = {
  "7-days": "7 dias",
  "30-days": "30 dias",
  all: "Tudo",
};

const PERIOD_DATELINES: Record<ProgressPeriod, string> = {
  "7-days": "Últimos 7 dias",
  "30-days": "Últimos 30 dias",
  all: "Todo o histórico",
};

const INSIGHTS = [
  "average-score",
  "bucket",
  "category",
  "correction",
  "finding-rate",
] as const;

type ProgressInsight = (typeof INSIGHTS)[number];

const DEFAULT_PERIOD: ProgressPeriod = "30-days";

const formatEvaluationDate = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(value));

const isProgressPeriod = (value: unknown): value is ProgressPeriod =>
  PERIODS.some((period) => period === value);

const isProgressInsight = (value: unknown): value is ProgressInsight =>
  INSIGHTS.some((insight) => insight === value);

const isErrorCategory = (value: unknown): value is ErrorCategory =>
  ERROR_CATEGORIES.some((category) => category === value);

// The URL carries only the period, the Text Kind and non-text identifiers, such as a bucket's two
// instants; a Correction selection travels in the history state (docs/adr/0008, 0050, 0053).
interface ProgressSearch {
  readonly category?: ErrorCategory | undefined;
  readonly from?: string | undefined;
  readonly insight?: ProgressInsight | undefined;
  readonly period?: ProgressPeriod | undefined;
  readonly textKind?: TextKind | undefined;
  readonly to?: string | undefined;
}

// A bucket selection only when both instants are ones the contract accepts (PC-05).
const decodeSelection = Schema.decodeUnknownOption(
  ProgressEvidenceSelectionSchema
);

const BUCKET_DATE = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

// A bucket starts at a midnight of the browser's time zone, the one Progress asked for (PC-01).
const bucketLabel = (from: string, to: string) => {
  const day = BUCKET_DATE.format(new Date(from));
  return Date.parse(to) - Date.parse(from) > 2 * 24 * 60 * 60 * 1000
    ? `Semana de ${day}`
    : day;
};

/** The Rubric Version as the interface writes it: "2-provisional" reads "2 (provisória)". */
const rubricLabel = (version: string) =>
  `Rubrica ${version.replace(/-provisional$/u, " (provisória)")}`;

const selectionFor = (
  search: ProgressSearch,
  correction: ProgressCorrection | undefined
): ProgressEvidenceSelection | undefined => {
  if (search.insight === "category") {
    return search.category === undefined
      ? undefined
      : { category: search.category, kind: "category" };
  }

  if (search.insight === "correction") {
    return correction === undefined
      ? undefined
      : {
          correction: correction.correction,
          kind: "correction",
          originalText: correction.originalText,
        };
  }

  if (search.insight === "bucket") {
    return Option.getOrUndefined(
      decodeSelection({ from: search.from, kind: "bucket", to: search.to })
    );
  }

  if (search.insight === undefined) {
    return;
  }

  return { kind: search.insight };
};

/** A Correction beside its original, both in English (docs/adr/0048). */
const CorrectionPair = ({
  correction,
  originalText,
}: {
  readonly correction: string;
  readonly originalText: string;
}) => (
  <>
    <span lang="en">{originalText}</span> → <span lang="en">{correction}</span>
  </>
);

const selectionLabel = (selection: ProgressEvidenceSelection): ReactNode => {
  switch (selection.kind) {
    case "average-score": {
      return "Nota média";
    }
    case "bucket": {
      return bucketLabel(selection.from, selection.to);
    }
    case "category": {
      return ERROR_CATEGORY_WORDS[selection.category];
    }
    case "correction": {
      return <CorrectionPair {...selection} />;
    }
    default: {
      return "Taxa de erros";
    }
  }
};

const evaluationsLabel = (count: number) =>
  countLabel(count, "avaliação", "avaliações");

const findingsLabel = (count: number) => countLabel(count, "erro", "erros");

const wordsLabel = (count: number) =>
  countLabel(count, "palavra em inglês", "palavras em inglês");

const evidenceLinkClassName =
  "text-pen font-sans text-[13px] font-semibold whitespace-nowrap underline underline-offset-3";

/** "Últimos 30 dias · 4 de ago. a 3 de set. · Rubrica 1". */
const dateline = (summary: ProgressSummary) => {
  const [first] = summary.series;
  const last = summary.series.at(-1);
  const span =
    first === undefined || last === undefined
      ? []
      : [
          summary.period === "all"
            ? `desde ${shortDay(first)}`
            : `${shortDay(first)} a ${shortDay(last)}`,
        ];
  return [
    PERIOD_DATELINES[summary.period],
    ...span,
    rubricLabel(summary.rubricVersion),
  ].join(" · ");
};

const ReportHead = ({
  period,
  progressSummary,
  textKind,
}: {
  readonly period: ProgressPeriod;
  readonly progressSummary: ProgressSummary;
  readonly textKind: TextKind | undefined;
}) => {
  const navigate = routeApi.useNavigate();

  return (
    <header className="border-ink flex flex-col gap-4 border-b-2 pb-4 min-[1100px]:flex-row min-[1100px]:items-end min-[1100px]:justify-between">
      <div>
        <p className="eyebrow">{dateline(progressSummary)}</p>
        <h1 className="text-display mt-2 mb-2" id="progress-title">
          Progresso
        </h1>
        {/* Progress reads the Learner's work (docs/adr/0030). */}
        <p className="text-ink-3 text-sm">
          Só textos de trabalho entram aqui. O treino fica de fora.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-5">
        <nav aria-label="Período" className="flex gap-1">
          {PERIODS.map((candidate) => (
            <Link
              aria-current={candidate === period ? "page" : undefined}
              className="text-ink-2 aria-[current=page]:text-ink aria-[current=page]:highlighter-stroke px-2 py-1 text-sm aria-[current=page]:font-semibold"
              key={candidate}
              search={{ period: candidate, textKind }}
              to="/progress"
            >
              {PERIOD_LABELS[candidate]}
            </Link>
          ))}
        </nav>
        <label className="text-ink-3 flex items-center gap-2 text-[13px]">
          Tipo de texto
          <select
            className="border-rule bg-paper text-ink rounded-sm border px-2 py-1 text-sm"
            onChange={(event) => {
              const { value } = event.target;
              void navigate({
                search: {
                  period,
                  textKind: isTextKind(value) ? value : undefined,
                },
                to: "/progress",
              });
            }}
            value={textKind ?? ""}
          >
            <option value="">Todos</option>
            {TEXT_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {TEXT_KIND_WORDS[kind]}
              </option>
            ))}
          </select>
        </label>
      </div>
    </header>
  );
};

const Figures = ({
  period,
  progressSummary,
  textKind,
}: {
  readonly period: ProgressPeriod;
  readonly progressSummary: ProgressSummary;
  readonly textKind: TextKind | undefined;
}) => (
  <section
    aria-label="Resumo do período"
    className="border-rule grid border-b min-[1100px]:grid-cols-[1.5fr_1fr_1fr_1fr]"
  >
    <section aria-label="Taxa de erros" className="figure flex flex-col gap-1">
      <p>
        <b className="pen text-[76px] leading-[0.8]">
          {progressSummary.findingRate === null
            ? "sem taxa"
            : formatRate(progressSummary.findingRate)}
        </b>{" "}
        <span className="text-ink-2 block text-sm">
          erros por 100 palavras em inglês
        </span>
      </p>
      <p className="eyebrow font-normal">
        Medida principal · {findingsLabel(progressSummary.findingCount)} em{" "}
        {countLabel(
          progressSummary.evaluatedEnglishWordCount,
          "palavra",
          "palavras"
        )}
      </p>
      <Link
        className={evidenceLinkClassName}
        search={{ insight: "finding-rate", period, textKind }}
        to="/progress"
      >
        Ver os erros
      </Link>
    </section>
    <section aria-label="Avaliações" className="figure">
      <p>
        <b className="text-heading block text-[46px] leading-none">
          {formatNumber(progressSummary.evaluationCount)}
        </b>{" "}
        <span className="text-ink-2 text-sm">
          {progressSummary.evaluationCount === 1 ? "avaliação" : "avaliações"}
        </span>
      </p>
    </section>
    <section aria-label="Palavras em inglês" className="figure">
      <p>
        <b className="text-heading block text-[46px] leading-none">
          {formatNumber(progressSummary.evaluatedEnglishWordCount)}
        </b>{" "}
        <span className="text-ink-2 text-sm">
          {progressSummary.evaluatedEnglishWordCount === 1
            ? "palavra em inglês"
            : "palavras em inglês"}
        </span>
      </p>
    </section>
    <section aria-label="Nota média" className="figure flex flex-col gap-1">
      <p>
        <b className="text-heading block text-[46px] leading-none">
          {progressSummary.averageScore === null
            ? "sem nota"
            : formatNumber(progressSummary.averageScore)}
        </b>{" "}
        <span className="text-ink-2 text-sm">
          nota média
          {progressSummary.averageBand === null
            ? null
            : ` · ${PROFICIENCY_BAND_WORDS[progressSummary.averageBand]}`}
        </span>
      </p>
      <p className="eyebrow font-normal">Secundária</p>
      <Link
        className={evidenceLinkClassName}
        search={{ insight: "average-score", period, textKind }}
        to="/progress"
      >
        Ver as avaliações
      </Link>
    </section>
  </section>
);

// The Progress Insights in sentences: each category's recurrence and Findings, then each
// recurring Correction, each opening its evidence.
const Observations = ({
  period,
  progressSummary,
  textKind,
}: {
  readonly period: ProgressPeriod;
  readonly progressSummary: ProgressSummary;
  readonly textKind: TextKind | undefined;
}) => (
  <section
    aria-labelledby="progress-observations"
    className="border-rule mt-7 border-t pt-6"
  >
    <h2 className="text-heading-sm" id="progress-observations">
      Observações
    </h2>
    <ol className="prose-serif mt-2 grid list-decimal gap-3 pl-5 text-[17px]">
      {progressSummary.categoryRecurrences.map(
        ({ category, evaluationCount, recurrencePercentage }) => {
          const word = ERROR_CATEGORY_WORDS[category];
          const findings =
            progressSummary.categoryDistributions.find(
              (entry) => entry.category === category
            )?.findingCount ?? 0;
          return (
            <li key={category}>
              {word}: {findingsLabel(findings)}, em {evaluationCount} de{" "}
              {evaluationsLabel(progressSummary.evaluationCount)} (
              {formatRate(recurrencePercentage)}%).{" "}
              <Link
                aria-label={`Ver os erros: ${word}`}
                className={evidenceLinkClassName}
                search={{ category, insight: "category", period, textKind }}
                to="/progress"
              >
                Ver os erros
              </Link>
            </li>
          );
        }
      )}
      {progressSummary.recurringCorrections.map(
        ({ correction, occurrenceCount, originalText }) => (
          <li key={`${originalText}-${correction}`}>
            Correção recorrente: <span lang="en">{originalText}</span> virou{" "}
            <span lang="en">{correction}</span>{" "}
            {countLabel(occurrenceCount, "vez", "vezes")}.{" "}
            <Link
              aria-label={`Ver os erros: ${originalText} virou ${correction}`}
              className={evidenceLinkClassName}
              search={{ insight: "correction", period, textKind }}
              state={{ progressCorrection: { correction, originalText } }}
              to="/progress"
            >
              Ver os erros
            </Link>
          </li>
        )
      )}
    </ol>
  </section>
);

const SegmentCounts = ({ segment }: { readonly segment: ProgressSegment }) => (
  <ul className="text-ink-2 space-y-1 text-sm">
    <li>{evaluationsLabel(segment.evaluationCount)}</li>
    <li>{wordsLabel(segment.evaluatedEnglishWordCount)}</li>
    <li>{findingsLabel(segment.findingCount)}</li>
  </ul>
);

const OtherRubrics = ({
  segments,
}: {
  readonly segments: readonly ProgressSegment[];
}) => (
  <section
    aria-labelledby="progress-other-rubrics"
    className="border-rule mt-7 border-t pt-6"
  >
    <h2 className="text-heading-sm" id="progress-other-rubrics">
      Outras rubricas
    </h2>
    <p className="text-ink-3 mt-1 text-sm">
      Estas avaliações usam outra rubrica, por isso ficam à parte.
    </p>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {segments.map((segment) => (
        <div
          className="border-rule bg-paper-2 space-y-2 rounded-sm border p-4"
          key={segment.rubricVersion}
        >
          <h3 className="font-semibold">
            {rubricLabel(segment.rubricVersion)}
          </h3>
          <SegmentCounts segment={segment} />
        </div>
      ))}
    </div>
  </section>
);

// The evidence of a selection, near the top of the sheet: the router scrolls to the top on each
// navigation, so the evidence a link opens is what the Learner sees next.
const EvidencePanel = ({
  evidence,
  period,
  textKind,
}: {
  readonly evidence: ProgressEvidence;
  readonly period: ProgressPeriod;
  readonly textKind: TextKind | undefined;
}) => (
  <section
    aria-label="Evidência"
    className="border-rule bg-paper-2 mt-6 rounded-sm border p-5"
  >
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="eyebrow">Evidência</p>
        <h2 aria-live="polite" className="text-heading-sm mt-1 break-words">
          {selectionLabel(evidence.selection)}
        </h2>
        <p className="text-ink-3 mt-1 text-xs">
          Das avaliações do período escolhido.
        </p>
      </div>
      <Link
        aria-label="Fechar a evidência"
        className="text-ink-2 text-sm underline underline-offset-3"
        search={{ period, textKind }}
        to="/progress"
      >
        Fechar
      </Link>
    </div>

    <div className="mt-5 grid gap-6 min-[1100px]:grid-cols-2">
      {evidence.selection.kind === "average-score" ? null : (
        <div>
          <h3 className="text-sm font-semibold">Erros</h3>
          <ol aria-label="Erros" className="mt-2 space-y-3">
            {evidence.findings.map((finding) => (
              <li
                className="border-pen bg-paper space-y-1.5 border-l-[3px] p-3"
                key={`${finding.evaluationId}-${finding.findingIndex}`}
              >
                <p className="eyebrow">
                  {ERROR_CATEGORY_WORDS[finding.category]} ·{" "}
                  {FINDING_SEVERITY_WORDS[finding.severity]}
                </p>
                <p className="prose-serif break-words">
                  <CorrectionPair {...finding} />
                </p>
                <p className="text-ink-2 text-xs leading-5 wrap-anywhere">
                  {finding.explanation}
                </p>
                <p className="text-ink-3 text-xs leading-5">
                  {finding.evaluationSummary} ·{" "}
                  <time dateTime={finding.evaluatedAt}>
                    {formatEvaluationDate(finding.evaluatedAt)}
                  </time>
                </p>
                <Link
                  className={evidenceLinkClassName}
                  params={{ evaluationId: finding.evaluationId }}
                  to="/evaluations/$evaluationId"
                >
                  Abrir avaliação
                </Link>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div>
        <h3 className="text-sm font-semibold">Avaliações</h3>
        <ol aria-label="Avaliações" className="divide-rule mt-2 divide-y">
          {evidence.evaluations.map((evaluation) => (
            <li className="space-y-1 py-3 first:pt-0" key={evaluation.id}>
              <p className="text-sm font-medium break-words">
                {evaluation.summary}
              </p>
              <p className="text-ink-3 text-xs leading-5">
                <time dateTime={evaluation.evaluatedAt}>
                  {formatEvaluationDate(evaluation.evaluatedAt)}
                </time>{" "}
                · {wordsLabel(evaluation.evaluatedEnglishWordCount)} ·{" "}
                {findingsLabel(evaluation.findingCount)}
              </p>
              <p className="text-sm font-semibold">
                {evaluation.score} · {PROFICIENCY_BAND_WORDS[evaluation.band]}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  </section>
);

const ProgressPage = () => {
  const { evidence, progressSummary, recentDays } = routeApi.useLoaderData();
  const search = routeApi.useSearch();
  const { period = DEFAULT_PERIOD, textKind } = search;
  // What the charts mark as open: the bucket or the Error Category the search selects (#392).
  const selectedBucket =
    search.insight === "bucket" &&
    search.from !== undefined &&
    search.to !== undefined
      ? { from: search.from, to: search.to }
      : undefined;
  const selectedCategory =
    search.insight === "category" ? search.category : undefined;
  const hasEvidence = progressSummary.evaluationCount > 0;

  return (
    <main aria-labelledby="progress-title" className="progress-sheet">
      <ReportHead
        period={period}
        progressSummary={progressSummary}
        textKind={textKind}
      />
      {evidence === null ? null : (
        <EvidencePanel
          evidence={evidence}
          period={period}
          textKind={textKind}
        />
      )}

      {recentDays.some(isNonEmpty) ? (
        <WeeklyNoteSection days={recentDays} />
      ) : null}

      {hasEvidence ? (
        <>
          <Figures
            period={period}
            progressSummary={progressSummary}
            textKind={textKind}
          />
          <div className="grid gap-12 pt-6 min-[1100px]:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
            <FindingRateTrend
              period={period}
              selectedBucket={selectedBucket}
              series={progressSummary.series}
              textKind={textKind}
            />
            <KindComparison byKind={progressSummary.byKind} />
          </div>
          <div className="border-rule mt-7 border-t pt-6">
            <CategoryByDay
              period={period}
              selectedCategory={selectedCategory}
              series={progressSummary.series}
              textKind={textKind}
            />
          </div>
          <div className="border-rule mt-7 border-t pt-6">
            <RecurringErrors period={period} series={progressSummary.series} />
          </div>
          <Observations
            period={period}
            progressSummary={progressSummary}
            textKind={textKind}
          />
        </>
      ) : (
        <div className="py-16 text-center">
          <h2 className="text-heading-sm">Nenhuma avaliação neste período.</h2>
          <p className="text-ink-3 mt-2 text-sm">
            Avalie um texto para acompanhar seu progresso.
          </p>
          <Link
            className="bg-ink text-paper mt-5 inline-block rounded-sm px-5 py-2.5 text-sm font-semibold"
            to="/"
          >
            Escrever um texto
          </Link>
        </div>
      )}

      {progressSummary.incompatibleSegments.length > 0 ? (
        <OtherRubrics segments={progressSummary.incompatibleSegments} />
      ) : null}
    </main>
  );
};

export const Route = createFileRoute("/progress")({
  component: ProgressPage,
  loader: async ({ context, deps, location }) => {
    const period = deps.period ?? DEFAULT_PERIOD;
    const { textKind } = deps;
    const selection = selectionFor(deps, location.state.progressCorrection);
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    const [progressSummary, evidence, recent] = await Promise.all([
      context.evaluationClient.getProgressSummary({
        period,
        textKind,
        timeZone,
      }),
      selection === undefined
        ? null
        : context.evaluationClient.getProgressEvidence({
            period,
            selection,
            textKind,
          }),
      // The week's note compares 14 days of every Text Kind, whatever the page shows (#501).
      period === "30-days" && textKind === undefined
        ? null
        : context.evaluationClient.getProgressSummary({
            period: "30-days",
            timeZone,
          }),
    ]);

    return {
      evidence,
      progressSummary,
      recentDays: (recent ?? progressSummary).series,
    };
  },
  loaderDeps: ({ search }: { search: ProgressSearch }) => search,
  preloadStaleTime: 0,
  validateSearch: (search: Record<string, unknown>): ProgressSearch => ({
    category: isErrorCategory(search.category) ? search.category : undefined,
    from: typeof search.from === "string" ? search.from : undefined,
    insight: isProgressInsight(search.insight) ? search.insight : undefined,
    period: isProgressPeriod(search.period) ? search.period : undefined,
    textKind: isTextKind(search.textKind) ? search.textKind : undefined,
    to: typeof search.to === "string" ? search.to : undefined,
  }),
});
