// The Exercise in Caderno grifado (docs/adr/0054, #405): a round of Exercises on a worksheet, one
// at a time. Ported from Grifando src/components/exercises/ExercisePractice.tsx (74dbb9f). The
// Academy client replaces Grifando's fetch and aiFetch: a missing key is the hosted browser's
// MissingAIKeyError or, in the local profile, the server's AI_KEY_REQUIRED answer (docs/adr/0034).
// The /exercises page lays the worksheet on the notebook's left page and its notes on the right
// page; Today's review lays the worksheet under its challenge, and the notes beside it (#428). The
// interface speaks Portuguese (docs/adr/0048); the Exercise itself stays in English.
import { errorCategoryOf } from "@grifando/contract";
import type {
  ErrorCategory,
  ExerciseGenerationRequest,
  GradedAttempt,
  PendingExercise,
} from "@grifando/contract";
import { cn } from "@grifando/ui/utils";
import { useRouteContext } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";

import { KeyNotice } from "../../components/key-notice";
import { BUTTON, SECONDARY_BUTTON } from "../../components/notebook/buttons";
import { PenTick } from "../../components/notebook/pen-tick";
import { EXERCISE_TYPE_WORDS } from "../../words";
import { AcademyRequestError, isKeyRequired } from "./academy-client";
import type { AcademyClient } from "./academy-client";
import { academyFailureMessage } from "./academy-failure";
import { AttemptForm, GradedAnswer } from "./attempt-form";
import { BusyStatus, EXERCISE_STEPS } from "./busy-status";
import { ExerciseResult } from "./exercise-result";

/** A round: the Exercises the Learner works through, and whether each answer so far was right. */
export interface Round {
  readonly exercises: readonly PendingExercise[];
  readonly outcomes: readonly boolean[];
}

type Failure = { readonly keyRequired: true } | { readonly message: string };

export type PracticeState =
  | { readonly kind: "loading" }
  | { readonly failure: Failure; readonly kind: "failed" }
  // Nothing to practice; `finished` is the round just done, if any.
  | { readonly finished: Round | null; readonly kind: "idle" }
  | { readonly kind: "generating" }
  // `error`: why the last check of this Exercise failed; the round and the answer stay.
  | {
      readonly error?: string;
      readonly kind: "answering";
      readonly round: Round;
    }
  | {
      readonly answer: string;
      readonly kind: "graded";
      readonly result: GradedAttempt;
      readonly round: Round;
    };

const GENERIC_ERROR = "Algo deu errado. Tente de novo.";

// The generation route answers 422 before the Learner's first Mistake Pattern exists.
const NO_PATTERNS =
  "Ainda não há padrões de erro para treinar aqui. Escreva um texto primeiro para ganhar exercícios feitos dos seus erros.";

const failureOf = (error: unknown): Failure => {
  if (isKeyRequired(error)) {
    return { keyRequired: true };
  }
  if (error instanceof AcademyRequestError && error.status === 422) {
    return { message: NO_PATTERNS };
  }
  return { message: academyFailureMessage(error, GENERIC_ERROR) };
};

// A set of Exercises as the next state: a new round, nothing to practice, or the failure.
const toRoundState = async (
  request: Promise<readonly PendingExercise[]>
): Promise<PracticeState> => {
  try {
    const exercises = await request;
    return exercises.length > 0
      ? { kind: "answering", round: { exercises, outcomes: [] } }
      : { finished: null, kind: "idle" };
  } catch (error) {
    return { failure: failureOf(error), kind: "failed" };
  }
};

// One graded Attempt as the next state, its outcome added to the round; a failure keeps the
// Exercise on the page, to check again.
const toGradedState = async (
  request: Promise<GradedAttempt>,
  round: Round,
  answer: string
): Promise<PracticeState> => {
  try {
    const result = await request;
    return {
      answer,
      kind: "graded",
      result,
      round: { ...round, outcomes: [...round.outcomes, result.isCorrect] },
    };
  } catch (error) {
    return {
      error: academyFailureMessage(error, GENERIC_ERROR),
      kind: "answering",
      round,
    };
  }
};

const generate = (client: AcademyClient, request: ExerciseGenerationRequest) =>
  toRoundState(client.generateExercises(request));

const pendingOf = async (
  client: AcademyClient,
  errorCategory: ErrorCategory | undefined
) => {
  const pending = await client.listPendingExercises();
  return errorCategory === undefined
    ? pending
    : pending.filter(
        ({ pattern }) =>
          pattern !== null &&
          errorCategoryOf(pattern.category) === errorCategory
      );
};

/** The round on the page: the one in progress, or the one just finished. */
export const roundOf = (state: PracticeState): Round | null => {
  if (state.kind === "answering" || state.kind === "graded") {
    return state.round;
  }
  return state.kind === "idle" ? state.finished : null;
};

/** Where the Exercise on the page sits in its round: the one to answer, or the one just graded. */
export const positionOf = (state: PracticeState): number | null => {
  if (state.kind === "answering") {
    return state.round.outcomes.length;
  }
  return state.kind === "graded" ? state.round.outcomes.length - 1 : null;
};

const exercisesOfArticle = async (client: AcademyClient, articleId: string) => {
  const { exercises } = await client.openArticle(articleId);
  return exercises;
};

/**
 * Where a page's round comes from, when not from the pending Exercises: Today's review generates
 * one that mixes the patterns of that Evaluation's Occurrences with due patterns, and Leitura
 * takes the shared Exercises of an Article (docs/adr/0062).
 */
interface RoundSource {
  readonly afterEvaluationId?: string;
  readonly articleId?: string;
  /** Progresso's link: the pending Exercises, and new ones, of one Error Category (#495). */
  readonly errorCategory?: ErrorCategory;
}

const firstRound = (
  client: AcademyClient,
  { afterEvaluationId, articleId, errorCategory }: RoundSource
) => {
  if (articleId !== undefined) {
    return toRoundState(exercisesOfArticle(client, articleId));
  }
  return afterEvaluationId === undefined
    ? toRoundState(pendingOf(client, errorCategory))
    : generate(client, { afterEvaluationId });
};

export const useExercisePractice = ({
  afterEvaluationId,
  articleId,
  errorCategory,
}: RoundSource = {}) => {
  const firstKind =
    afterEvaluationId === undefined && articleId === undefined
      ? "loading"
      : "generating";
  const { academyClient } = useRouteContext({ from: "__root__" });
  const [state, setState] = useState<PracticeState>({ kind: firstKind });
  const [answer, setAnswer] = useState("");
  const [checking, setChecking] = useState(false);

  const load = useCallback(
    () =>
      firstRound(academyClient, {
        ...(afterEvaluationId === undefined ? {} : { afterEvaluationId }),
        ...(articleId === undefined ? {} : { articleId }),
        ...(errorCategory === undefined ? {} : { errorCategory }),
      }),
    [academyClient, afterEvaluationId, articleId, errorCategory]
  );

  useEffect(() => {
    let cancelled = false;
    const show = async () => {
      const next = await load();
      if (!cancelled) {
        setState(next);
      }
    };
    void show();
    return () => {
      cancelled = true;
    };
  }, [load]);

  // Tentar de novo loads the page's first round again; a new round starts with no answer.
  const handleRetry = async () => {
    setAnswer("");
    setState({ kind: firstKind });
    setState(await load());
  };

  const handleGenerate = async () => {
    setAnswer("");
    setState({ kind: "generating" });
    setState(
      await generate(academyClient, {
        ...(afterEvaluationId === undefined ? {} : { afterEvaluationId }),
        ...(errorCategory === undefined ? {} : { errorCategory }),
      })
    );
  };

  const handleCheck = async () => {
    if (state.kind !== "answering" || answer.trim().length === 0 || checking) {
      return;
    }
    const exercise = state.round.exercises[state.round.outcomes.length];
    if (exercise === undefined) {
      return;
    }
    setChecking(true);
    const next = await toGradedState(
      academyClient.submitAttempt(exercise.id, answer),
      state.round,
      answer
    );
    setChecking(false);
    setState(next);
  };

  const handleNext = () => {
    if (state.kind !== "graded") {
      return;
    }
    const { round } = state;
    setAnswer("");
    setState(
      round.outcomes.length < round.exercises.length
        ? { kind: "answering", round }
        : { finished: round, kind: "idle" }
    );
  };

  return {
    answer,
    checking,
    handleAnswerChange: setAnswer,
    handleCheck,
    handleGenerate,
    handleNext,
    handleRetry,
    state,
  };
};

export type ExercisePracticeModel = ReturnType<typeof useExercisePractice>;

type TitleLevel = "h1" | "h2";

const PRIMARY = cn(
  BUTTON,
  "cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
);

// The worksheet's title: H's size on its own page, and under Today's challenge a size below that
// page's own title.
const titleClass = (level: TitleLevel) =>
  cn(
    "font-display text-ink m-0 leading-[1.12] font-semibold tracking-[-0.01em]",
    level === "h1" ? "text-[clamp(28px,2.1vw,40px)]" : "text-[26px]"
  );

const outcomeWords = (outcome: boolean | undefined) => {
  if (outcome === undefined) {
    return "a fazer";
  }
  return outcome ? "certo" : "errado";
};

// The round's boxes beside the dateline: a tick or a cross in each answered one.
const RoundMarks = ({ round }: { readonly round: Round }) => (
  <ol
    aria-label="Exercícios desta rodada"
    className="m-0 flex list-none flex-wrap gap-1.5 p-0"
  >
    {round.exercises.map((exercise, index) => {
      const outcome = round.outcomes[index];
      return (
        <li
          className="border-ink-3 grid size-6 place-items-center rounded-[3px] border-[1.5px]"
          key={exercise.id}
        >
          <span className="sr-only">{`Exercício ${index + 1}: ${outcomeWords(outcome)}`}</span>
          {outcome === undefined ? null : <PenTick correct={outcome} />}
        </li>
      );
    })}
  </ol>
);

const SheetTop = ({
  exercise,
  position,
  round,
}: {
  readonly exercise: PendingExercise;
  readonly position: number;
  readonly round: Round;
}) => (
  <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5">
    <p className="eyebrow m-0">
      {`Treino · exercício ${position + 1} de ${round.exercises.length} · ${EXERCISE_TYPE_WORDS[exercise.type]}`}
    </p>
    <RoundMarks round={round} />
  </div>
);

const FOOT =
  "border-rule mt-8 flex flex-wrap items-center justify-end gap-4 border-t pt-5";

// The Exercise before an Attempt: its question, and Conferir once there is an answer; `error`
// says why the last check failed.
const AnsweringSheet = ({
  error,
  practice,
  round,
  title: Title,
  titleId,
}: {
  readonly error: string | undefined;
  readonly practice: ExercisePracticeModel;
  readonly round: Round;
  readonly title: TitleLevel;
  readonly titleId: string | undefined;
}) => {
  const position = round.outcomes.length;
  const exercise = round.exercises[position];
  if (exercise === undefined) {
    return null;
  }
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void practice.handleCheck();
  };

  return (
    <form onSubmit={onSubmit}>
      <SheetTop exercise={exercise} position={position} round={round} />
      <Title className={cn(titleClass(Title), "mt-5")} id={titleId} lang="en">
        {exercise.prompt.instruction}
      </Title>
      <AttemptForm
        answer={practice.answer}
        exercise={exercise.prompt}
        onAnswerChange={practice.handleAnswerChange}
      />
      <div className={FOOT}>
        {error === undefined ? null : (
          <p
            className="text-pen m-0 mr-auto text-sm font-semibold"
            role="alert"
          >
            {error}
          </p>
        )}
        <button
          className={PRIMARY}
          disabled={practice.answer.trim().length === 0 || practice.checking}
          type="submit"
        >
          Conferir
        </button>
      </div>
    </form>
  );
};

// The Exercise after an Attempt: the answer as the teacher marks it, the feedback, and the way on.
const GradedSheet = ({
  answer,
  onNext,
  result,
  round,
  title: Title,
  titleId,
}: {
  readonly answer: string;
  readonly onNext: () => void;
  readonly result: GradedAttempt;
  readonly round: Round;
  readonly title: TitleLevel;
  readonly titleId: string | undefined;
}) => {
  const position = round.outcomes.length - 1;
  const exercise = round.exercises[position];
  if (exercise === undefined) {
    return null;
  }
  const following = round.exercises[position + 1];

  return (
    <div>
      <SheetTop exercise={exercise} position={position} round={round} />
      <Title className={cn(titleClass(Title), "mt-5")} id={titleId} lang="en">
        {exercise.prompt.instruction}
      </Title>
      <GradedAnswer answer={answer} result={result} />
      <ExerciseResult
        answer={answer}
        exerciseId={exercise.id}
        heading={Title === "h1" ? "h2" : "h3"}
        pattern={exercise.pattern}
        result={result}
      />
      <div className={FOOT}>
        {following === undefined ? null : (
          <span className="text-ink-3 text-[13px]">
            {`Próximo: ${EXERCISE_TYPE_WORDS[following.type].toLowerCase()}`}
          </span>
        )}
        <button className={PRIMARY} onClick={onNext} type="button">
          {following === undefined ? "Concluir" : "Continuar"}
        </button>
      </div>
    </div>
  );
};

const correctCount = (round: Round) => round.outcomes.filter(Boolean).length;

// Nothing to practice: the round just finished, if any, and a new one on request.
const IdleSheet = ({
  finished,
  onGenerate,
  title: Title,
  titleId,
}: {
  readonly finished: Round | null;
  readonly onGenerate: () => void;
  readonly title: TitleLevel;
  readonly titleId: string | undefined;
}) => (
  <div>
    <Title className={titleClass(Title)} id={titleId}>
      {finished === null
        ? "Nenhum exercício para fazer agora"
        : "Rodada concluída"}
    </Title>
    <p className="text-ink-2 mt-3 max-w-[60ch] text-[15.5px] leading-relaxed">
      {finished === null
        ? "Os exercícios saem dos erros dos seus textos. Escreva um texto, ou gere uma rodada com os padrões de erro que você já tem."
        : `Você acertou ${correctCount(finished)} de ${finished.exercises.length}.`}
    </p>
    <div className="mt-6">
      <button className={PRIMARY} onClick={onGenerate} type="button">
        {finished === null ? "Gerar exercícios" : "Gerar mais exercícios"}
      </button>
    </div>
  </div>
);

/**
 * The worksheet: the Exercise on the page, or what stands in for it. `title` is the level of its
 * heading, h1 on its own page and h2 under Today's challenge.
 */
export const ExerciseWorksheet = ({
  finished,
  practice,
  title: Title,
  titleId,
}: {
  /** What follows a finished round, in place of the offer of a new one. */
  readonly finished?: ReactNode;
  readonly practice: ExercisePracticeModel;
  readonly title: TitleLevel;
  readonly titleId?: string;
}) => {
  const { state } = practice;

  if (state.kind === "answering") {
    return (
      <AnsweringSheet
        error={state.error}
        practice={practice}
        round={state.round}
        title={Title}
        titleId={titleId}
      />
    );
  }

  if (state.kind === "graded") {
    return (
      <GradedSheet
        answer={state.answer}
        onNext={practice.handleNext}
        result={state.result}
        round={state.round}
        title={Title}
        titleId={titleId}
      />
    );
  }

  if (state.kind === "idle") {
    if (finished !== undefined) {
      return finished;
    }
    return (
      <IdleSheet
        finished={state.finished}
        onGenerate={() => {
          void practice.handleGenerate();
        }}
        title={Title}
        titleId={titleId}
      />
    );
  }

  if (state.kind === "generating") {
    return (
      <div>
        <Title className={titleClass(Title)} id={titleId}>
          Gerando exercícios
        </Title>
        <BusyStatus className="mt-4" steps={EXERCISE_STEPS} />
      </div>
    );
  }

  return (
    <div>
      <Title className={titleClass(Title)} id={titleId}>
        Exercícios
      </Title>
      {state.kind === "loading" ? (
        <p aria-live="polite" className="text-ink-3 mt-4">
          Carregando exercícios…
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {"keyRequired" in state.failure ? (
            <KeyNotice purpose="exercises" />
          ) : (
            <p className="text-pen m-0 text-sm font-semibold" role="alert">
              {state.failure.message}
            </p>
          )}
          <button
            className={SECONDARY_BUTTON}
            onClick={() => {
              void practice.handleRetry();
            }}
            type="button"
          >
            Tentar de novo
          </button>
        </div>
      )}
    </div>
  );
};
