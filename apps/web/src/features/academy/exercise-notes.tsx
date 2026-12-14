// The Exercise's right page (docs/adr/0054, #405): the notes beside the worksheet, the Mistake
// Pattern the Exercise practices and the round. The pattern shows how many times it came back,
// never its Mastery Level or its Recall (ADR 0054, decision 6), and its example only after the
// Attempt, since the example is usually the Exercise's answer (AR-09).
import type { ExercisePattern } from "@grifando/contract";
import { useId } from "react";

import { PenTick } from "../../components/notebook/pen-tick";
import { Page } from "../../components/notebook/spread";
import { EXERCISE_TYPE_WORDS, MISTAKE_CATEGORY_WORDS } from "../../words";
import { positionOf, roundOf } from "./exercise-practice";
import type { ExercisePracticeModel, Round } from "./exercise-practice";

const SECTION =
  "border-rule mt-6 border-t border-dashed pt-5 first-of-type:mt-5";

const timesWords = (count: number) =>
  `${count} ${count === 1 ? "vez" : "vezes"} nos seus textos`;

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
          <span className="sr-only" lang="pt-BR">
            Erro:{" "}
          </span>
          <s className="text-ink-3 decoration-pen decoration-[1.5px]">
            {pattern.exampleOriginal}
          </s>{" "}
          <span className="sr-only" lang="pt-BR">
            Correção:{" "}
          </span>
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
        <PatternNote
          pattern={pattern}
          showExample={practice.state.kind === "graded"}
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
