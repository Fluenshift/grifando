// The open notebook of one Evaluation (docs/adr/0054, decisions 2 and 3), composed of the notebook
// parts: the Learner's text on the left page, each Finding under the highlighter with its
// Correction in pen above it and each Suggestion underlined in blue; the corrections on the right
// page in reading order (the counts, the bands and the Score, the Judge's summary, one note per
// Finding and Suggestion, then the corrected version), so a phone stacks the Errors before the
// corrected version. Hovering or focusing a mark lights its note, and the other way round. Before
// the first Evaluation each page says what it will hold. The Writing Desk shows it under its strip.
import type { Evaluation, TextKind } from "@grifando/contract";
import { Link } from "@tanstack/react-router";
import type { ReactNode, Ref } from "react";
import { useId, useState } from "react";

import { MarkedText } from "../../components/notebook/marked-text";
import { FindingNote, SuggestionNote } from "../../components/notebook/notes";
import { BandList, ScoreLoop } from "../../components/notebook/score";
import { Page, Spread } from "../../components/notebook/spread";
import { TEXT_KIND_WORDS } from "../../words";
import { countLabel, rateLabel } from "../progress/series-parts";

/** A Text Kind's word; the English ones (Prompt, Issue, Pull request) are marked as English. */
export const KindWord = ({ kind }: { readonly kind: TextKind }) => (
  <span lang={kind === "other" ? undefined : "en"}>
    {TEXT_KIND_WORDS[kind]}
  </span>
);

const dayFormatter = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" });
const timeFormatter = new Intl.DateTimeFormat("pt-BR", { timeStyle: "short" });

/** When an Evaluation was made, in the browser's time zone: "hoje, 14:32" for today's. */
const formatWhen = (evaluatedAt: string) => {
  const when = new Date(evaluatedAt);
  const day =
    when.toDateString() === new Date().toDateString()
      ? "hoje"
      : dayFormatter.format(when);
  return `${day}, ${timeFormatter.format(when)}`;
};

/** The Rubric Version as the interface writes it: "2-provisional" reads "Rubrica 2 (provisória)". */
const rubricLabel = (version: string) =>
  `Rubrica ${version.replace(/-provisional$/u, " (provisória)")}`;

/** The left page's counts: the English words, the Finding Rate and the Rubric Version. */
const countsLine = ({
  evaluatedEnglishWordCount: words,
  findings,
  rubricVersion,
}: Evaluation) =>
  [
    countLabel(words, "palavra em inglês", "palavras em inglês"),
    words > 0 ? rateLabel((findings.length / words) * 100) : null,
    rubricLabel(rubricVersion),
  ]
    .filter((part) => part !== null)
    .join(" · ");

/** The Errors and Suggestions an Evaluation holds, as the right page counts them. */
const notesCount = ({ findings, suggestions }: Evaluation) =>
  `${countLabel(findings.length, "erro", "erros")} · ${countLabel(suggestions.length, "sugestão", "sugestões")}`;

const PAGE_HEADING = "text-heading text-ink mt-1";

const EmptySpread = ({ className }: { readonly className?: string }) => {
  const leftHeadingId = useId();
  const rightHeadingId = useId();

  return (
    <Spread
      className={className}
      left={
        <Page aria-labelledby={leftHeadingId} side="left">
          <h2 className={PAGE_HEADING} id={leftHeadingId}>
            Seu texto
          </h2>
          <p className="text-ink-3 mt-2 text-sm">
            Depois de avaliar, seu texto aparece aqui, com cada erro grifado e a
            correção escrita acima.
          </p>
        </Page>
      }
      right={
        <Page aria-labelledby={rightHeadingId} side="right">
          <h2 className={PAGE_HEADING} id={rightHeadingId}>
            Correções
          </h2>
          <p className="text-ink-3 mt-2 text-sm">
            A nota, uma anotação para cada erro e sugestão e a versão corrigida
            aparecem aqui.
          </p>
        </Page>
      }
    />
  );
};

interface EvaluationNotebookProps {
  readonly className?: string;
  readonly evaluation: Evaluation | null;
  /** Prefixes the ids of the notes the marks point at; unique on the screen. */
  readonly idPrefix: string;
  /** What the left page offers under the text, such as the Writing Desk's "Revisar este texto". */
  readonly leftPageAction?: ReactNode;
  /** The left page, which a screen focuses when a new Evaluation arrives. */
  readonly leftPageRef?: Ref<HTMLElement>;
  /** A practice text, whose dateline says Treino: its Text Kind is always other (TK-09). */
  readonly practice?: boolean;
}

const EvaluatedSpread = ({
  className,
  evaluation,
  idPrefix,
  leftPageAction,
  leftPageRef,
  practice = false,
}: EvaluationNotebookProps & { readonly evaluation: Evaluation }) => {
  const [activeMarkId, setActiveMarkId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const leftHeadingId = useId();
  const rightHeadingId = useId();
  const correctedHeadingId = useId();
  const { findings, suggestions } = evaluation;

  // A note lights its mark while hovered or focused; leaving it puts out only its own light.
  const lightWhile = (markId: string) => (active: boolean) => {
    setActiveMarkId((current) => {
      if (active) {
        return markId;
      }
      return current === markId ? null : current;
    });
  };

  const copyCorrectedText = async () => {
    try {
      await navigator.clipboard.writeText(evaluation.correctedText);
      setCopied(true);
    } catch {
      // A browser that refuses the clipboard leaves the corrected version to select by hand.
      setCopied(false);
    }
  };

  return (
    <Spread
      className={className}
      left={
        <Page
          aria-labelledby={leftHeadingId}
          className="flex min-w-0 flex-col outline-none"
          ref={leftPageRef}
          side="left"
          tabIndex={-1}
        >
          <p className="eyebrow">
            {practice ? (
              <span>Treino</span>
            ) : (
              <KindWord kind={evaluation.textKind} />
            )}
            {" · "}
            <time dateTime={evaluation.evaluatedAt}>
              {formatWhen(evaluation.evaluatedAt)}
            </time>
          </p>
          <h2 className={PAGE_HEADING} id={leftHeadingId}>
            Seu texto
          </h2>
          <p className="text-ink-3 mt-2 text-[13px]">
            {countsLine(evaluation)}
          </p>
          <MarkedText
            activeMarkId={activeMarkId}
            className="text-ink mt-5 text-[clamp(19px,1.32vw,25px)]"
            findings={findings}
            idPrefix={idPrefix}
            onActiveMarkChange={setActiveMarkId}
            suggestions={suggestions}
            text={evaluation.originalText}
          />
          {leftPageAction}
        </Page>
      }
      right={
        <Page aria-labelledby={rightHeadingId} className="min-w-0" side="right">
          <div className="border-rule flex flex-wrap items-start justify-between gap-x-5 gap-y-2 border-b pb-2">
            <div>
              <p className="eyebrow">{notesCount(evaluation)}</p>
              <h2 className={PAGE_HEADING} id={rightHeadingId}>
                Correções
              </h2>
              <BandList
                band={evaluation.band}
                className="mt-1 max-[479px]:grid-cols-1 max-[479px]:gap-y-1.5"
              />
            </div>
            <ScoreLoop band={evaluation.band} score={evaluation.score} />
          </div>
          <p className="text-ink-2 mt-3 text-sm">{evaluation.summary}</p>
          {findings.length + suggestions.length > 0 ? (
            <ol
              aria-label="Erros e sugestões"
              className="mt-4 grid list-none grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-x-8 gap-y-3 p-0 wrap-anywhere"
            >
              {findings.map((finding, index) => {
                const markId = `finding-${index}`;
                return (
                  <FindingNote
                    active={activeMarkId === markId}
                    finding={finding}
                    id={`${idPrefix}-${markId}`}
                    key={markId}
                    number={index + 1}
                    onActiveChange={lightWhile(markId)}
                  />
                );
              })}
              {suggestions.map((suggestion, index) => {
                const markId = `suggestion-${index}`;
                return (
                  <SuggestionNote
                    active={activeMarkId === markId}
                    id={`${idPrefix}-${markId}`}
                    key={markId}
                    onActiveChange={lightWhile(markId)}
                    suggestion={suggestion}
                  />
                );
              })}
            </ol>
          ) : (
            <p className="text-ink-2 mt-4 text-sm">Nenhum erro neste texto.</p>
          )}
          <section aria-labelledby={correctedHeadingId} className="mt-5">
            <div className="flex items-baseline gap-3">
              <h3 className="eyebrow text-pen-green" id={correctedHeadingId}>
                Versão corrigida
              </h3>
              <button
                className="text-pen-blue focus-visible:outline-pen-blue cursor-pointer text-[13px] font-semibold underline underline-offset-4 focus-visible:outline-2"
                onClick={() => {
                  void copyCorrectedText();
                }}
                type="button"
              >
                {copied ? "Copiado" : "Copiar"}
              </button>
            </div>
            <p
              className="prose-serif text-ink-2 mt-2 text-[15.5px] break-words whitespace-pre-wrap"
              lang="en"
            >
              {evaluation.correctedText}
            </p>
          </section>
          <Link
            className="text-ink-2 hover:text-ink focus-visible:outline-pen-blue mt-5 inline-flex text-[13px] font-medium underline underline-offset-4 focus-visible:outline-2"
            params={{ evaluationId: evaluation.id }}
            to="/evaluations/$evaluationId"
          >
            Abrir avaliação
          </Link>
        </Page>
      }
    />
  );
};

export const EvaluationNotebook = ({
  className,
  evaluation,
  ...props
}: EvaluationNotebookProps) =>
  evaluation === null ? (
    <EmptySpread className={className} />
  ) : (
    // A new Evaluation starts with no lit note and nothing copied.
    <EvaluatedSpread
      className={className}
      evaluation={evaluation}
      key={evaluation.id}
      {...props}
    />
  );
