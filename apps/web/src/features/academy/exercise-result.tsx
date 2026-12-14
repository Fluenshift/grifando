// The feedback after an Attempt, a teacher's note on the worksheet (docs/adr/0054, #405): the
// verdict, the right sentence and the explanation together, with the tags of the Mistake Pattern
// it practices, and for a wrong answer "Explicar minha resposta". Ported from Grifando
// src/components/exercises/ExerciseResult.tsx (74dbb9f). The explanation is the Trainer's text,
// in Portuguese since #372; an Exercise generated before it keeps its English one.
import type { ExercisePattern, GradedAttempt } from "@grifando/contract";
import { matchingAnswer } from "@grifando/core/answer-checking";
import { useRouteContext } from "@tanstack/react-router";
import { useEffect, useId, useRef, useState } from "react";

import { Tag } from "../../components/notebook/notes";
import { PenTick } from "../../components/notebook/pen-tick";
import { MISTAKE_CATEGORY_WORDS } from "../../words";
import { isKeyRequired } from "./academy-client";
import { academyFailureMessage } from "./academy-failure";
import { closestAnswer, splitTemplate } from "./attempt-form";
import { BusyStatus, ButtonSpinner, EXPLAIN_STEPS } from "./busy-status";
import { ExerciseKeyNotice } from "./exercise-key-notice";

export const SECONDARY_BUTTON =
  "border-ink-3/60 text-ink hover:border-ink focus-visible:outline-pen-blue inline-flex cursor-pointer items-center gap-2 rounded border bg-transparent px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-45";

type ExplanationState =
  | { readonly kind: "idle" }
  | { readonly kind: "loading" }
  | { readonly kind: "done"; readonly text: string }
  | { readonly kind: "error"; readonly message: string }
  | { readonly kind: "keyRequired" };

const EXPLANATION_ERROR =
  "Não deu para explicar esta resposta agora. A correção continua valendo.";

// The explanation as the next view state; a missing key points to the key's page.
const explanationState = async (
  request: Promise<string>
): Promise<ExplanationState> => {
  try {
    return { kind: "done", text: await request };
  } catch (error) {
    return isKeyRequired(error)
      ? { kind: "keyRequired" }
      : {
          kind: "error",
          message: academyFailureMessage(error, EXPLANATION_ERROR),
        };
  }
};

// "Explicar minha resposta": an optional Trainer call on request; the grade above is already
// final and never changes.
const ExplainMyAnswer = ({
  attemptId,
  exerciseId,
}: {
  readonly attemptId: string;
  readonly exerciseId: string;
}) => {
  const { academyClient } = useRouteContext({ from: "__root__" });
  const [state, setState] = useState<ExplanationState>({ kind: "idle" });

  const handleExplain = async () => {
    setState({ kind: "loading" });
    setState(
      await explanationState(
        academyClient.explainAttempt(exerciseId, attemptId)
      )
    );
  };

  if (state.kind === "done") {
    return (
      <p className="text-ink-2 m-0 mt-3 text-[15.5px] leading-relaxed">
        {state.text}
      </p>
    );
  }

  return (
    <div className="mt-4 space-y-2">
      <button
        className={SECONDARY_BUTTON}
        disabled={state.kind === "loading"}
        onClick={() => {
          void handleExplain();
        }}
        type="button"
      >
        {state.kind === "loading" ? (
          <>
            <ButtonSpinner /> Explicando…
          </>
        ) : (
          "Explicar minha resposta"
        )}
      </button>
      {state.kind === "loading" ? <BusyStatus steps={EXPLAIN_STEPS} /> : null}
      {state.kind === "error" ? (
        <p className="text-pen m-0 text-sm font-semibold" role="alert">
          {state.message}
        </p>
      ) : null}
      {state.kind === "keyRequired" ? <ExerciseKeyNotice /> : null}
    </div>
  );
};

const Verdict = ({ result }: { readonly result: GradedAttempt }) => {
  if (result.isCorrect) {
    return "Certo!";
  }
  if (result.exercise.type === "FILL_BLANK") {
    return (
      <>
        Quase! A resposta certa é{" "}
        <span className="pen text-[1.45em]" lang="en">
          {result.exercise.acceptableAnswers[0]}
        </span>
        .
      </>
    );
  }
  return "Quase! Veja a resposta certa.";
};

// The whole sentence, right: the blank filled in, the right option, or the right rewrite or
// translation. A right answer comes back as the answer key spells it, since the grader forgives
// case and a final period; a wrong one is shown the acceptable answer closest to it.
const RightSentence = ({
  answer,
  result,
}: {
  readonly answer: string;
  readonly result: GradedAttempt;
}) => {
  const { exercise, isCorrect } = result;
  const given = answer.trim();

  if (exercise.type === "FILL_BLANK") {
    const { after, before } = splitTemplate(exercise.template);
    return (
      <>
        {before}
        <b className="font-semibold">
          {(isCorrect
            ? matchingAnswer(given, exercise.acceptableAnswers)
            : undefined) ?? exercise.acceptableAnswers[0]}
        </b>
        {after}
      </>
    );
  }
  if (exercise.type === "MULTIPLE_CHOICE") {
    return exercise.options[exercise.correctOptionIndex] ?? null;
  }
  return isCorrect
    ? (matchingAnswer(given, exercise.acceptableAnswers) ?? given)
    : closestAnswer(given, exercise.acceptableAnswers);
};

const PatternTags = ({ pattern }: { readonly pattern: ExercisePattern }) => (
  <div className="mt-3 flex flex-wrap gap-1.5">
    {pattern.l1Transfer ? (
      <Tag className="text-pen-blue border-[#b9cbe3] bg-[#eef3fa]">
        Vem do português
      </Tag>
    ) : null}
    <Tag>{MISTAKE_CATEGORY_WORDS[pattern.category]}</Tag>
  </div>
);

export const ExerciseResult = ({
  answer,
  exerciseId,
  heading: Heading,
  pattern,
  result,
}: {
  readonly answer: string;
  readonly exerciseId: string;
  /** The level of the verdict's heading, one under the worksheet's title. */
  readonly heading: "h2" | "h3";
  readonly pattern: ExercisePattern | null;
  readonly result: GradedAttempt;
}) => {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The verdict takes the focus from Conferir, which the feedback replaces.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section
      aria-labelledby={headingId}
      className="exercise-feedback mt-8"
      data-correct={result.isCorrect ? "true" : "false"}
    >
      <div className="flex items-start gap-3">
        <PenTick className="mt-0.5 size-[30px]" correct={result.isCorrect} />
        <div className="min-w-0">
          <Heading
            className="font-display text-ink m-0 text-[23px] leading-[1.25] font-semibold outline-none"
            id={headingId}
            ref={headingRef}
            tabIndex={-1}
          >
            <Verdict result={result} />
          </Heading>
          <p className="exercise-feedback-sentence" lang="en">
            <RightSentence answer={answer} result={result} />
          </p>
        </div>
      </div>
      <div className="exercise-feedback-note">
        <p className="text-ink-2 m-0 text-[15.5px] leading-relaxed">
          {result.explanation}
        </p>
        {pattern === null ? null : <PatternTags pattern={pattern} />}
        {result.isCorrect ? null : (
          <ExplainMyAnswer
            attemptId={result.attemptId}
            exerciseId={exerciseId}
          />
        )}
      </div>
    </section>
  );
};
