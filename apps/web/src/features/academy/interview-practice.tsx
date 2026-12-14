// A text-based mock interview on the Treino notebook's page (docs/adr/0054, #406), restyled and
// translated only, since ADR 0046 defers it. Ported from Grifando
// src/components/interview/InterviewPractice.tsx (74dbb9f): each answer is a practice Writing
// Sample, its Evaluation is the turn's feedback (docs/adr/0010), and a failed Enrichment keeps the
// answer for the Learner to post again, since no failed session is retried (docs/adr/0024). The
// server's English messages give way to the screen's own words (docs/adr/0048).
import type {
  InterviewAnswerResult,
  InterviewTurnRef,
  SampleLimits,
  StartedInterview,
} from "@grifando/contract";
import { cn } from "@grifando/ui/utils";
import { useRouteContext } from "@tanstack/react-router";
import { useState } from "react";

import { isKeyRequired } from "./academy-client";
import { academyFailureMessage } from "./academy-failure";
import { BusyStatus, ButtonSpinner, INTERVIEW_STEPS } from "./busy-status";
import { SECONDARY_BUTTON } from "./exercise-result";
import { KeyRequiredNotice } from "./key-required-notice";
import { BUTTON } from "./treino-notebook";
import { TurnFeedback } from "./turn-feedback";
import type { CompletedTurn } from "./turn-feedback";
import { WritingSheet } from "./writing-sheet";

const GENERIC_ERROR = "Não deu certo agora. Tente de novo em um instante.";

// The answer's Evaluation was saved but the Enrichment failed (docs/adr/0024): it can go again.
const ENRICHMENT_FAILURE =
  "Não deu para analisar esta resposta agora. Ela continua aqui: tente de novo.";

const PRIMARY = cn(
  BUTTON,
  "cursor-pointer items-center gap-2 disabled:cursor-not-allowed disabled:opacity-55"
);

// A failed request as the screen shows it: the key notice, or its words in Portuguese.
const failureOf = (error: unknown) =>
  isKeyRequired(error)
    ? { keyRequired: true }
    : { errorMessage: academyFailureMessage(error, GENERIC_ERROR) };

interface Interviewing {
  readonly currentTurn: InterviewTurnRef;
  readonly history: readonly CompletedTurn[];
  readonly sessionId: string;
}

type State =
  | {
      readonly errorMessage?: string;
      readonly keyRequired?: boolean;
      readonly kind: "idle";
    }
  | { readonly kind: "starting" }
  | (Interviewing & {
      readonly errorMessage?: string;
      readonly keyRequired?: boolean;
      readonly kind: "active";
    })
  | (Interviewing & { readonly kind: "submitting" })
  | { readonly history: readonly CompletedTurn[]; readonly kind: "ended" };

// The new interview as the next view state.
const startState = async (
  request: Promise<StartedInterview>
): Promise<State> => {
  try {
    const { sessionId, turn } = await request;
    return { currentTurn: turn, history: [], kind: "active", sessionId };
  } catch (error) {
    return { ...failureOf(error), kind: "idle" };
  }
};

// One answer's result as the next view state; `answered` is true when the sheet empties.
const answerState = async (
  request: Promise<InterviewAnswerResult>,
  interviewing: Interviewing,
  answer: string
): Promise<{ readonly answered: boolean; readonly state: State }> => {
  try {
    const result = await request;
    if (result.status === "failed") {
      return {
        answered: false,
        state: {
          ...interviewing,
          errorMessage: ENRICHMENT_FAILURE,
          kind: "active",
        },
      };
    }
    const history = [
      ...interviewing.history,
      {
        answer,
        evaluation: result.evaluation,
        naturalVersion: result.naturalVersion,
        question: interviewing.currentTurn.question,
      },
    ];
    return {
      answered: true,
      state:
        result.status === "ended"
          ? { history, kind: "ended" }
          : {
              currentTurn: result.nextTurn,
              history,
              kind: "active",
              sessionId: interviewing.sessionId,
            },
    };
  } catch (error) {
    return {
      answered: false,
      state: {
        ...interviewing,
        ...failureOf(error),
        kind: "active",
      },
    };
  }
};

// Ending is best-effort: the wrap-up shows regardless.
const endQuietly = async (request: Promise<void>) => {
  try {
    await request;
  } catch {
    // Grifando showed the wrap-up whatever the route answered.
  }
};

export const InterviewPractice = ({
  sampleLimits,
}: {
  // The Deploy Profile's caps, which size the answer sheet (docs/adr/0006).
  readonly sampleLimits: SampleLimits;
}) => {
  const { academyClient } = useRouteContext({ from: "__root__" });
  const [state, setState] = useState<State>({ kind: "idle" });
  const [answer, setAnswer] = useState("");

  const handleStart = async () => {
    setState({ kind: "starting" });
    setState(await startState(academyClient.startInterview()));
  };

  const handleSubmit = async () => {
    if (state.kind !== "active") {
      return;
    }
    const interviewing: Interviewing = {
      currentTurn: state.currentTurn,
      history: state.history,
      sessionId: state.sessionId,
    };
    setState({ ...interviewing, kind: "submitting" });
    const next = await answerState(
      academyClient.answerInterviewTurn(
        state.sessionId,
        state.currentTurn.id,
        answer
      ),
      interviewing,
      answer
    );
    if (next.answered) {
      setAnswer("");
    }
    setState(next.state);
  };

  const handleEnd = async () => {
    if (state.kind !== "active") {
      return;
    }
    const { history } = state;
    await endQuietly(academyClient.endInterview(state.sessionId));
    setState({ history, kind: "ended" });
  };

  const handleRestart = () => {
    setAnswer("");
    setState({ kind: "idle" });
  };

  if (state.kind === "idle" || state.kind === "starting") {
    return (
      <div className="space-y-5">
        <p className="text-ink-2 m-0 max-w-[60ch] text-[15px]">
          Uma entrevista de engenharia de software por escrito. O entrevistador
          faz uma pergunta, você responde em inglês, e cada resposta é avaliada
          como qualquer outro texto.
        </p>
        {state.kind === "idle" && state.keyRequired === true ? (
          <KeyRequiredNotice />
        ) : null}
        {state.kind === "idle" && state.errorMessage !== undefined ? (
          <p className="text-pen m-0 text-sm" role="alert">
            {state.errorMessage}
          </p>
        ) : null}
        <button
          className={PRIMARY}
          disabled={state.kind === "starting"}
          onClick={() => {
            void handleStart();
          }}
          type="button"
        >
          {state.kind === "starting" ? "Começando…" : "Começar a entrevista"}
        </button>
      </div>
    );
  }

  if (state.kind === "ended") {
    return (
      <div className="space-y-6">
        {state.history.map((turn, index) => (
          <TurnFeedback
            index={index}
            key={`${String(index)}:${turn.question}`}
            turn={turn}
          />
        ))}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-heading-sm text-ink m-0">Entrevista concluída.</p>
          <button
            className={SECONDARY_BUTTON}
            onClick={handleRestart}
            type="button"
          >
            Começar uma nova entrevista
          </button>
        </div>
      </div>
    );
  }

  const isSubmitting = state.kind === "submitting";

  return (
    <div className="space-y-6">
      {state.history.map((turn, index) => (
        <TurnFeedback
          index={index}
          key={`${String(index)}:${turn.question}`}
          turn={turn}
        />
      ))}

      <section className="space-y-5">
        <div>
          <p className="eyebrow">Pergunta {state.history.length + 1}</p>
          <h2 className="text-heading-sm text-ink mt-1" lang="en">
            {state.currentTurn.question}
          </h2>
        </div>
        <WritingSheet
          disabled={isSubmitting}
          label="Sua resposta"
          maxLength={sampleLimits.sampleMaxCharacters}
          minHeight="min-h-[210px]"
          onChange={setAnswer}
          placeholder="Responda em inglês…"
          value={answer}
        />
        {state.kind === "active" && state.keyRequired === true ? (
          <KeyRequiredNotice />
        ) : null}
        {state.kind === "active" && state.errorMessage !== undefined ? (
          <p className="text-pen m-0 text-sm" role="alert">
            {state.errorMessage}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            className={PRIMARY}
            disabled={isSubmitting || answer.trim().length === 0}
            onClick={() => {
              void handleSubmit();
            }}
            type="button"
          >
            {isSubmitting ? (
              <>
                <ButtonSpinner /> Avaliando…
              </>
            ) : (
              "Enviar resposta"
            )}
          </button>
          <button
            className={SECONDARY_BUTTON}
            disabled={isSubmitting}
            onClick={() => {
              void handleEnd();
            }}
            type="button"
          >
            Encerrar a entrevista
          </button>
        </div>
        {isSubmitting ? <BusyStatus steps={INTERVIEW_STEPS} /> : null}
      </section>
    </div>
  );
};
