// The Treino's notebook (docs/adr/0054, #404), shared by the Treino home and Today: the dateline
// of today's challenge, and the right page with the Exercises, three Mistake Patterns to review and
// the other Treino modes. The patterns due for review come first, so Recall still picks them, and
// the page shows neither Recall nor Mastery Level (ADR 0054). The interface speaks Portuguese
// (docs/adr/0048).
import { TECHNICAL_CATEGORIES } from "@grifando/contract";
import type { DailyChallenge, NotebookPattern } from "@grifando/contract";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useId } from "react";

import { BUTTON } from "../../components/notebook/buttons";
import { Page } from "../../components/notebook/spread";
import { MISTAKE_CATEGORY_WORDS } from "../../words";
import type { AcademyClient } from "./academy-client";

/** What the right page shows: the Exercises and the Mistake Notebook's patterns. */
export interface Treino {
  readonly exercisesDone: number;
  readonly exercisesReady: number;
  readonly patterns: readonly NotebookPattern[];
}

/**
 * The Treino for a page that does not depend on it, such as a writing page's right page: null
 * when it cannot be read, so the page still lets the Learner write (#446).
 */
export const loadTreinoIfAvailable = async (
  academyClient: AcademyClient
): Promise<Treino | null> => {
  try {
    const { treino } = await loadTreino(academyClient);
    return treino;
  } catch {
    return null;
  }
};

/** Reads what the Treino's notebook shows, with today's challenge from the dashboard. */
export const loadTreino = async (
  academyClient: AcademyClient
): Promise<{
  readonly dailyChallenge: DailyChallenge;
  readonly treino: Treino;
}> => {
  const [dashboard, notebook, pendingExercises] = await Promise.all([
    academyClient.getAcademyDashboard(),
    academyClient.getMistakeNotebook(),
    academyClient.listPendingExercises(),
  ]);
  return {
    dailyChallenge: dashboard.dailyChallenge,
    treino: {
      exercisesDone: dashboard.progress.exercisesCompleted,
      exercisesReady: pendingExercises.length,
      patterns: notebook.patterns,
    },
  };
};

const DAY = 24 * 60 * 60 * 1000;

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** Whole days from a moment to today, in the browser's days. */
export const daysSince = (moment: string) =>
  Math.round((startOfDay(new Date()) - startOfDay(new Date(moment))) / DAY);

/** When a pattern last came back, in the browser's days: hoje, ontem or há N dias. */
export const lastSeenWords = (lastSeenAt: string) => {
  const days = daysSince(lastSeenAt);
  if (days <= 0) {
    return "hoje";
  }
  return days === 1 ? "ontem" : `há ${days} dias`;
};

/** Three patterns to review: those due first, each group in the notebook's order. */
const toReview = (patterns: readonly NotebookPattern[]) =>
  [
    ...patterns.filter((pattern) => pattern.due),
    ...patterns.filter((pattern) => !pattern.due),
  ].slice(0, 3);

const datelineFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long",
  weekday: "long",
});

/** The small line above today's challenge: Treino and today's date, in the browser's. */
const todayDateline = () => `Treino · ${datelineFormatter.format(new Date())}`;

export const TreinoDateline = () => (
  <p className="eyebrow">{todayDateline()}</p>
);

const SECTION_LABEL = "eyebrow";

const ExercisesBox = ({
  exercisesDone,
  exercisesReady,
}: Pick<Treino, "exercisesDone" | "exercisesReady">) => {
  const headingId = useId();
  const ready =
    exercisesReady === 1
      ? "1 pronto, feito dos seus erros."
      : `${exercisesReady} prontos, feitos dos seus erros.`;

  return (
    <section
      aria-labelledby={headingId}
      className="border-ink-3 flex flex-wrap items-center justify-between gap-4 rounded-md border border-dashed px-5 py-4"
    >
      <div>
        <h2 className="text-heading-sm text-ink" id={headingId}>
          Exercícios
        </h2>
        <p className="text-ink-2 mt-1 text-sm">
          {exercisesReady === 0
            ? "Nenhum exercício pronto agora. Eles saem dos erros dos seus textos."
            : `${ready}${exercisesDone > 0 ? ` Você já fez ${exercisesDone}.` : ""}`}
        </p>
      </div>
      <Link className={BUTTON} to="/exercises">
        {exercisesReady === 0 ? "Abrir exercícios" : "Continuar"}
      </Link>
    </section>
  );
};

/** A Mistake Pattern on a line: its example corrected in pen, and how often it came back. */
export const PatternItem = ({
  pattern,
}: {
  readonly pattern: NotebookPattern;
}) => (
  <li className="border-rule grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b py-3">
    <p className="m-0 text-[17px]" lang="en">
      <s className="text-ink-3 decoration-pen font-serif decoration-[1.5px]">
        {pattern.exampleOriginal}
      </s>{" "}
      <span className="pen text-[1.3em]">{pattern.exampleCorrection}</span>
    </p>
    <p className="text-ink-3 col-start-1 m-0 mt-0.5 text-[13px]">
      {[
        MISTAKE_CATEGORY_WORDS[pattern.category],
        pattern.l1Transfer ? "vem do português" : null,
        `última vez ${lastSeenWords(pattern.lastSeenAt)}`,
      ]
        .filter((part) => part !== null)
        .join(" · ")}
    </p>
    <span className="pen col-start-2 row-span-2 row-start-1 text-2xl">
      {pattern.occurrenceCount}
      <span aria-hidden="true">×</span>
      <span className="sr-only">
        {` ${pattern.occurrenceCount === 1 ? "vez" : "vezes"} nos seus textos`}
      </span>
    </span>
  </li>
);

const notebookLink = (count: number) => {
  if (count === 0) {
    return "Abrir o caderno de erros";
  }
  return count === 1
    ? "Abrir o caderno inteiro, com 1 padrão"
    : `Abrir o caderno inteiro, com os ${count} padrões`;
};

const ToReview = ({
  patterns,
}: {
  readonly patterns: readonly NotebookPattern[];
}) => {
  const headingId = useId();
  const picked = toReview(patterns);

  return (
    <section aria-labelledby={headingId} className="mt-8">
      <p className={SECTION_LABEL}>Caderno de erros</p>
      <h2 className="text-heading text-ink mt-1" id={headingId}>
        Para revisar
      </h2>
      <p className="text-ink-3 mt-1 text-sm">
        Escolhidos dos seus erros para revisar hoje. Fique de olho neles
        enquanto escreve.
      </p>
      {picked.length === 0 ? (
        <p className="text-ink-2 mt-4 text-sm">
          Nenhum erro anotado ainda. Avalie um texto para começar o caderno.
        </p>
      ) : (
        <ul className="mt-2 list-none p-0">
          {picked.map((pattern) => (
            <PatternItem key={pattern.id} pattern={pattern} />
          ))}
        </ul>
      )}
      <Link
        className="text-pen hover:text-ink mt-4 inline-flex text-sm font-semibold underline underline-offset-4"
        to="/mistakes"
      >
        {notebookLink(patterns.length)}
        <span aria-hidden="true">&nbsp;→</span>
      </Link>
    </section>
  );
};

const OTHER_MODES: readonly {
  readonly detail: ReactNode;
  readonly name: string;
  readonly to:
    | "/explain-code"
    | "/interview"
    | "/leitura"
    | "/shadowing"
    | "/speaking"
    | "/technical";
}[] = [
  {
    detail: "Leia um trecho em inglês, pratique e escreva sobre ele",
    name: "Leitura",
    to: "/leitura",
  },
  {
    detail: "Cole um trecho e explique em inglês",
    name: "Explicar código",
    to: "/explain-code",
  },
  {
    detail: (
      <>
        {`${TECHNICAL_CATEGORIES.length} áreas, de `}
        <span lang="en">Backend</span> a <span lang="en">System Design</span>
      </>
    ),
    name: "Temas técnicos",
    to: "/technical",
  },
  {
    detail: "Perguntas e réplicas, por escrito",
    name: "Entrevista",
    to: "/interview",
  },
  {
    detail: "Um minuto sobre seu dia, transcrito no navegador",
    name: "Falar",
    to: "/speaking",
  },
  {
    detail: "Ouça suas frases corrigidas e grave sua voz",
    name: "Repetir em voz alta",
    to: "/shadowing",
  },
];

const OtherModes = () => {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="mt-8">
      <h2 className={SECTION_LABEL} id={headingId}>
        Outros treinos
      </h2>
      <ul className="mt-2 list-none p-0">
        {OTHER_MODES.map((mode) => (
          <li className="flex items-baseline gap-3 py-1.5" key={mode.to}>
            <Link
              className="text-ink hover:text-pen font-medium whitespace-nowrap no-underline"
              to={mode.to}
            >
              {mode.name}
            </Link>
            <i
              aria-hidden="true"
              className="border-ink-3/40 min-w-6 flex-1 border-b border-dotted"
            />
            <em className="text-ink-3 text-right text-sm not-italic">
              {mode.detail}
            </em>
          </li>
        ))}
      </ul>
    </section>
  );
};

/** The right page of a writing page whose Treino could not be read: the way to the Treino. */
const TreinoUnavailable = () => (
  <Page className="min-w-0" side="right">
    <p className={SECTION_LABEL}>Treino</p>
    <p className="text-ink-2 mt-2 text-sm">
      Não deu para carregar o Treino agora.
    </p>
    <Link
      className="text-pen hover:text-ink mt-3 inline-flex text-sm font-semibold underline underline-offset-4"
      to="/academy"
    >
      Abrir o Treino
    </Link>
  </Page>
);

/**
 * The Treino's right page: the Exercises, the patterns to review and the other modes; the way to
 * the Treino when it could not be read.
 */
export const TreinoRightPage = ({
  treino,
}: {
  readonly treino: Treino | null;
}) =>
  treino === null ? (
    <TreinoUnavailable />
  ) : (
    <Page className="min-w-0" side="right">
      <ExercisesBox
        exercisesDone={treino.exercisesDone}
        exercisesReady={treino.exercisesReady}
      />
      <ToReview patterns={treino.patterns} />
      <OtherModes />
    </Page>
  );
