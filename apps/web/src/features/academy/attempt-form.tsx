// One Exercise's question on the worksheet, and after an Attempt the Learner's answer as the
// teacher marks it (docs/adr/0054, decision 3.5): a wrong answer struck through in red with the
// right one in pen above it. Ported from Grifando src/components/exercises/ExerciseQuestion.tsx
// (74dbb9f). The Exercise stays in English (docs/adr/0048): its sentence, its options and the
// answer carry lang="en", only a translation's source sentence is Portuguese, and the
// Portuguese words around them carry lang="pt-BR".
import type { GradedAttempt, PublicExercise } from "@grifando/contract";
import { diffWords, findClosestAnswer } from "@grifando/core/answer-diff";
import { Fragment, useId } from "react";

import { PenTick } from "../../components/notebook/pen-tick";

// The Trainer writes a fill-in-the-blank template's blank as a run of underscores ("______").
const BLANK = /_{3,}/u;

/**
 * The words before and after a template's blank, with the template's own spacing, so a blank
 * that touches a word or a question mark stays touching it. A template without a blank keeps all
 * its words before the answer, a space apart from it.
 */
export const splitTemplate = (template: string) => {
  const blank = BLANK.exec(template);
  if (blank === null) {
    return { after: "", before: `${template.trimEnd()} ` };
  }
  return {
    after: template.slice(blank.index + blank[0].length),
    before: template.slice(0, blank.index),
  };
};

/** The right answer a wrong one is compared with: the acceptable answer closest to it. */
export const closestAnswer = (
  answer: string,
  acceptableAnswers: readonly string[]
) =>
  findClosestAnswer(answer, [...acceptableAnswers]) ??
  acceptableAnswers[0] ??
  "";

// The options of a multiple choice are lettered, as a worksheet letters them.
const letterOf = (index: number) => String.fromCodePoint(97 + index);

const quoted = (sentence: string) => `“${sentence}”`;

// The answer field's name, in Portuguese beside the English the field holds. Hidden, it names the
// field without being read twice.
const AnswerLabel = ({ id }: { readonly id: string }) => (
  <span hidden id={id} lang="pt-BR">
    Sua resposta
  </span>
);

export const AttemptForm = ({
  answer,
  exercise,
  onAnswerChange,
}: {
  readonly answer: string;
  readonly exercise: PublicExercise;
  readonly onAnswerChange: (value: string) => void;
}) => {
  const name = useId();
  const labelId = useId();

  if (exercise.type === "MULTIPLE_CHOICE") {
    return (
      <fieldset className="m-0 mt-6 border-0 p-0">
        <legend className="sr-only">Sua resposta</legend>
        <ol className="worksheet-options">
          {exercise.options.map((option, index) => (
            <li key={option}>
              <label className="worksheet-option cursor-pointer">
                <input
                  checked={answer === String(index)}
                  className="sr-only"
                  name={name}
                  onChange={() => {
                    onAnswerChange(String(index));
                  }}
                  type="radio"
                  value={String(index)}
                />
                <span aria-hidden="true" className="worksheet-option-letter">
                  {letterOf(index)}
                </span>
                <span lang="en">{option}</span>
              </label>
            </li>
          ))}
        </ol>
      </fieldset>
    );
  }

  if (exercise.type === "FILL_BLANK") {
    const { after, before } = splitTemplate(exercise.template);
    return (
      <>
        <AnswerLabel id={labelId} />
        <p className="worksheet-sentence" lang="en">
          {before}
          {/* A word in the middle of a sentence: a phone's keyboard leaves its first letter as typed. */}
          <input
            aria-labelledby={labelId}
            autoCapitalize="none"
            autoComplete="off"
            className="worksheet-blank-input"
            onChange={(event) => {
              onAnswerChange(event.target.value);
            }}
            value={answer}
          />
          {after}
        </p>
      </>
    );
  }

  return (
    <>
      {exercise.type === "REWRITE" ? (
        <p className="worksheet-sentence" lang="en">
          {quoted(exercise.original)}
        </p>
      ) : (
        <p className="worksheet-sentence">{quoted(exercise.sourceText)}</p>
      )}
      <AnswerLabel id={labelId} />
      <textarea
        aria-labelledby={labelId}
        className="worksheet-answer"
        lang="en"
        onChange={(event) => {
          onAnswerChange(event.target.value);
        }}
        rows={3}
        value={answer}
      />
    </>
  );
};

// A multiple choice after an Attempt: the chosen option struck through when wrong, and the right
// one ticked in pen.
const GradedOptions = ({
  answer,
  correctOptionIndex,
  options,
}: {
  readonly answer: string;
  readonly correctOptionIndex: number;
  readonly options: readonly string[];
}) => (
  <ol aria-label="Opções" className="worksheet-options mt-6">
    {options.map((option, index) => {
      const chosen = answer === String(index);
      const right = index === correctOptionIndex;
      return (
        <li
          className="worksheet-option"
          data-chosen={chosen ? "true" : undefined}
          key={option}
        >
          <span aria-hidden="true" className="worksheet-option-letter">
            {letterOf(index)}
          </span>
          <span>
            {chosen ? <span className="sr-only">Sua resposta: </span> : null}
            {right && !chosen ? (
              <span className="sr-only">Resposta certa: </span>
            ) : null}
            {chosen && !right ? (
              <s lang="en">{option}</s>
            ) : (
              <span lang="en">{option}</span>
            )}
          </span>
          {right ? <PenTick className="ml-auto self-center" correct /> : null}
        </li>
      );
    })}
  </ol>
);

// A wrong rewrite or translation compared word by word with the closest acceptable answer, each
// wrong word struck and each missing one in pen. The comparison skips case and punctuation, which
// the grader keeps inside an answer, so an answer wrong only there is struck whole.
const CorrectedSentence = ({
  acceptableAnswers,
  answer,
}: {
  readonly acceptableAnswers: readonly string[];
  readonly answer: string;
}) => {
  const expected = closestAnswer(answer, acceptableAnswers);
  const segments = diffWords(answer, expected);

  if (segments.every((segment) => segment.kind === "same")) {
    return (
      <>
        <del>{answer}</del> <ins>{expected}</ins>
      </>
    );
  }
  return segments.map((segment, index) => (
    <Fragment key={`${String(index)}:${segment.kind}`}>
      {index > 0 ? " " : null}
      {segment.kind === "removed" ? <del>{segment.text}</del> : null}
      {segment.kind === "added" ? <ins>{segment.text}</ins> : null}
      {segment.kind === "same" ? segment.text : null}
    </Fragment>
  ));
};

// A rewrite or a translation after an Attempt: a right one as written, ticked; a wrong one
// corrected.
const GradedSentence = ({
  acceptableAnswers,
  answer,
  isCorrect,
}: {
  readonly acceptableAnswers: readonly string[];
  readonly answer: string;
  readonly isCorrect: boolean;
}) => (
  <p className="worksheet-sentence" lang="en">
    {isCorrect ? (
      <>
        <span className="sr-only" lang="pt-BR">
          Sua resposta:{" "}
        </span>
        <span className="text-pen-blue">{answer}</span>{" "}
        <PenTick className="inline-block size-[0.8em]" correct />
      </>
    ) : (
      <>
        <span className="sr-only" lang="pt-BR">
          Sua resposta, corrigida:{" "}
        </span>
        <CorrectedSentence
          acceptableAnswers={acceptableAnswers}
          answer={answer}
        />
      </>
    )}
  </p>
);

/** The Learner's answer after an Attempt, marked as a teacher marks it. */
export const GradedAnswer = ({
  answer,
  result,
}: {
  readonly answer: string;
  readonly result: GradedAttempt;
}) => {
  const { exercise, isCorrect } = result;
  const given = answer.trim();

  if (exercise.type === "MULTIPLE_CHOICE") {
    return (
      <GradedOptions
        answer={answer}
        correctOptionIndex={exercise.correctOptionIndex}
        options={exercise.options}
      />
    );
  }

  if (exercise.type === "FILL_BLANK") {
    const { after, before } = splitTemplate(exercise.template);
    const expected = exercise.acceptableAnswers[0] ?? "";
    return (
      <p className="worksheet-sentence" lang="en">
        {before}
        {/* data-fix keeps the blank as wide as the correction written above it. */}
        <span
          className="worksheet-blank"
          data-fix={isCorrect ? undefined : expected}
        >
          <span className="sr-only" lang="pt-BR">
            Sua resposta:{" "}
          </span>
          {isCorrect ? (
            <span className="worksheet-student">{given}</span>
          ) : (
            <>
              <s className="worksheet-student">{given}</s>
              <span className="sr-only" lang="pt-BR">
                {" "}
                Resposta certa:{" "}
              </span>
              <span className="worksheet-fix">{expected}</span>
            </>
          )}
        </span>
        {after}
      </p>
    );
  }

  return (
    <>
      {exercise.type === "REWRITE" ? (
        <p className="worksheet-sentence" lang="en">
          {quoted(exercise.original)}
        </p>
      ) : (
        <p className="worksheet-sentence">{quoted(exercise.sourceText)}</p>
      )}
      <GradedSentence
        acceptableAnswers={exercise.acceptableAnswers}
        answer={given}
        isCorrect={isCorrect}
      />
    </>
  );
};
