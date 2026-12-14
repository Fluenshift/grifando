// The Exercise's right page (docs/adr/0054, #405): the notes beside the worksheet, the Mistake
// Pattern the Exercise practices and the round. The pattern shows how many times it came back,
// never its Mastery Level or its Recall (ADR 0054, decision 6). After the Attempt only, since they
// hold the Exercise's answer (AR-09), the notes show the pattern's example, the Learner's own
// sentence where it last appeared and the other texts where it did (#424).
import type {
  ExercisePattern,
  MistakeCategory,
  OccurrenceSentence,
  PatternOccurrence,
} from "@grifando/contract";
import { cn } from "@grifando/ui/utils";
import { useId } from "react";

import { PenTick } from "../../components/notebook/pen-tick";
import { Page } from "../../components/notebook/spread";
import {
  EXERCISE_TYPE_WORDS,
  IN_TEXT_KIND_WORDS,
  MISTAKE_CATEGORY_WORDS,
} from "../../words";
import { KindWord } from "../evaluations/evaluation-notebook";
import { positionOf, roundOf } from "./exercise-practice";
import type { ExercisePracticeModel, Round } from "./exercise-practice";
import { daysSince, lastSeenWords } from "./treino-notebook";

const SECTION =
  "border-rule mt-6 border-t border-dashed pt-5 first-of-type:mt-5";

const timesWords = (count: number) =>
  `${count} ${count === 1 ? "vez" : "vezes"} nos seus textos`;

// What a screen reader hears before a span and its rewriting: an Error and its Correction, or,
// for a Naturalness Note's pattern, which is no Error (CONTEXT.md), how the Learner wrote it and
// how it reads more naturally (#446).
const SPAN_LABELS = {
  error: { original: "Erro:", rewritten: "Correção:" },
  natural: { original: "Como você escreveu:", rewritten: "Mais natural:" },
} as const;

const SpanLabel = ({
  category,
  part,
}: {
  readonly category: MistakeCategory;
  readonly part: "original" | "rewritten";
}) => (
  <span className="sr-only" lang="pt-BR">
    {
      SPAN_LABELS[category === "UNNATURAL_PHRASING" ? "natural" : "error"][part]
    }{" "}
  </span>
);

const PatternNote = ({
  pattern,
  showExample,
}: {
  readonly pattern: ExercisePattern;
  readonly showExample: boolean;
}) => {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={SECTION}>
      <h3 className="eyebrow m-0" id={headingId}>
        O padrão
      </h3>
      {showExample ? (
        <p className="m-0 mt-2 font-serif text-lg leading-snug" lang="en">
          <SpanLabel category={pattern.category} part="original" />
          <s className="text-ink-3 decoration-pen decoration-[1.5px]">
            {pattern.exampleOriginal}
          </s>{" "}
          <SpanLabel category={pattern.category} part="rewritten" />
          <span className="pen text-[1.3em]">{pattern.exampleCorrection}</span>
        </p>
      ) : null}
      <p className="text-ink-3 m-0 mt-1.5 text-[13px]">
        {[
          MISTAKE_CATEGORY_WORDS[pattern.category],
          pattern.l1Transfer ? "vem do português" : null,
          timesWords(pattern.occurrenceCount),
        ]
          .filter((part) => part !== null)
          .join(" · ")}
      </p>
    </section>
  );
};

// Where the Learner's sentence sits: "No seu pull request de hoje", "Na sua issue de ontem",
// "No seu prompt, há 4 dias", the English kind marked as English.
const OriginWords = ({ evaluatedAt, textKind }: PatternOccurrence) => {
  const [place, kind] = IN_TEXT_KIND_WORDS[textKind];
  const days = daysSince(evaluatedAt);
  return (
    <>
      {`${place} `}
      {textKind === "other" ? kind : <span lang="en">{kind}</span>}
      {days < 2 ? ` de ${lastSeenWords(evaluatedAt)}` : `, há ${days} dias`}
    </>
  );
};

// The Learner's own sentence where the pattern last appeared: the span under the highlighter and
// its Correction in pen; the span alone when its sentence was not found.
const OriginNote = ({
  category,
  newest,
  sentence,
}: {
  readonly category: MistakeCategory;
  readonly newest: PatternOccurrence;
  readonly sentence: OccurrenceSentence | null;
}) => {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={SECTION}>
      <h3 className="eyebrow m-0" id={headingId}>
        <OriginWords {...newest} />
      </h3>
      <blockquote
        className="text-ink m-0 mt-2 font-serif text-lg leading-relaxed"
        lang="en"
      >
        {sentence?.before}
        <SpanLabel category={category} part="original" />
        <mark className="highlighter text-ink">
          {sentence?.span ?? newest.original}
        </mark>{" "}
        <SpanLabel category={category} part="rewritten" />
        <span className="pen text-[1.3em]">{newest.correction}</span>
        {sentence?.after}
      </blockquote>
    </section>
  );
};

// The pattern's other Occurrences, newest first: each span with its Text Kind and day.
const WhereNote = ({
  others,
}: {
  readonly others: readonly PatternOccurrence[];
}) => {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={SECTION}>
      <h3 className="eyebrow m-0" id={headingId}>
        Onde ele apareceu
      </h3>
      <ul className="m-0 mt-2 list-none p-0">
        {others.map((occurrence) => (
          <li
            className="border-rule flex flex-wrap items-baseline justify-between gap-x-3 border-b py-[7px]"
            key={`${occurrence.evaluatedAt} ${occurrence.original}`}
          >
            <span className="text-ink font-serif text-[15px]" lang="en">
              {occurrence.original}
            </span>{" "}
            <span className="text-ink-3 text-[12.5px]">
              <KindWord kind={occurrence.textKind} />
              {` · ${lastSeenWords(occurrence.evaluatedAt)}`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};

// The round in order: each Exercise's type, the one on the page marked, a tick or a cross beside
// each answered one.
const RoundList = ({
  position,
  round,
}: {
  readonly position: number | null;
  readonly round: Round;
}) => {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={SECTION}>
      <h3 className="eyebrow m-0" id={headingId}>
        Nesta rodada
      </h3>
      <ol className="m-0 mt-2 list-none columns-1 gap-x-[30px] p-0 sm:columns-2">
        {round.exercises.map((exercise, index) => {
          const outcome = round.outcomes[index];
          return (
            <li
              aria-current={index === position ? "step" : undefined}
              className="border-rule text-ink flex break-inside-avoid items-center gap-2.5 border-b py-[7px] text-[14.5px] aria-[current=step]:font-semibold"
              key={exercise.id}
            >
              <span
                aria-hidden="true"
                className="text-ink-3 w-3.5 text-[11px] font-bold"
              >
                {index + 1}
              </span>
              {EXERCISE_TYPE_WORDS[exercise.type]}
              {outcome === undefined ? null : (
                <>
                  <span className="sr-only">
                    {outcome ? ": certo" : ": errado"}
                  </span>
                  <PenTick className="ml-auto size-[18px]" correct={outcome} />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
};

// The pattern in the Learner's texts. Before the Attempt, only what gives no answer away: its
// Mistake Category, Vem do português and its count. After it, the Learner's sentence above, then
// O padrão and Onde ele apareceu, side by side on the wide layout.
const PatternTextsNotes = ({
  answered,
  pattern,
}: {
  readonly answered: boolean;
  readonly pattern: ExercisePattern;
}) => {
  const [newest, ...others] = pattern.occurrences;
  const showsOthers = answered && others.length > 0;

  return (
    <>
      {answered && newest !== undefined ? (
        <OriginNote
          category={pattern.category}
          newest={newest}
          sentence={pattern.sentence}
        />
      ) : null}
      <div
        className={cn(
          "grid gap-x-[30px]",
          showsOthers && "min-[1100px]:grid-cols-2"
        )}
      >
        <PatternNote pattern={pattern} showExample={answered} />
        {showsOthers ? <WhereNote others={others} /> : null}
      </div>
    </>
  );
};

export const ExerciseNotes = ({
  practice,
}: {
  readonly practice: ExercisePracticeModel;
}) => {
  const headingId = useId();
  const round = roundOf(practice.state);
  const position = positionOf(practice.state);
  const pattern =
    round === null || position === null
      ? null
      : (round.exercises[position]?.pattern ?? null);

  return (
    <Page aria-labelledby={headingId} className="min-w-0" side="right">
      <p className="eyebrow m-0">Anotações</p>
      <h2 className="text-heading text-ink m-0 mt-1" id={headingId}>
        Nos seus textos
      </h2>
      {pattern === null ? null : (
        <PatternTextsNotes
          answered={practice.state.kind === "graded"}
          pattern={pattern}
        />
      )}
      {round === null ? (
        <p className="text-ink-2 m-0 mt-4 max-w-[52ch] text-[15px] leading-relaxed">
          Cada exercício treina um padrão de erro dos seus textos. O padrão
          aparece aqui, ao lado do exercício.
        </p>
      ) : (
        <RoundList position={position} round={round} />
      )}
    </Page>
  );
};
