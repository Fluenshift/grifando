// The sheet of a Practice Prompt and, once evaluated, its results, on the Treino notebook's page
// that shows the prompt (docs/adr/0054, #406). Ported from Grifando
// src/components/writing/WritingCoach.tsx (74dbb9f): the text goes to practice writing
// (docs/adr/0026), and no failed session is retried, since an Evaluation cannot be evaluated again
// in place (docs/adr/0024); the Learner posts the text again. In Portuguese (docs/adr/0048): the
// server's English messages give way to the screen's own words.
import type {
  Evaluation,
  PracticeOccurrence,
  SampleLimits,
} from "@grifando/contract";
import { useRouteContext } from "@tanstack/react-router";
import { useState } from "react";

import { KeyNotice } from "../../components/key-notice";
import { SUBMIT_BUTTON } from "../../components/notebook/buttons";
import { academyFailureNotice } from "./academy-failure";
import { BusyStatus, ButtonSpinner, WRITING_STEPS } from "./busy-status";
import { PracticeEvaluation } from "./practice-evaluation";
import { WritingSheet } from "./writing-sheet";

const GENERIC_FAILURE_MESSAGE =
  "Não deu para avaliar este texto agora. Seu texto continua aqui.";

// The Evaluation was saved but the Enrichment failed (docs/adr/0026): the text can go again.
const ENRICHMENT_FAILURE_MESSAGE =
  "Não deu para terminar a avaliação deste texto agora. Seu texto continua aqui: tente de novo.";

export type ViewState =
  | {
      readonly errorMessage?: string;
      readonly keyRequired?: boolean;
      readonly kind: "editing";
    }
  | { readonly kind: "submitting" }
  | {
      readonly evaluation: Evaluation;
      readonly kind: "result";
      readonly naturalVersion: string | null;
      readonly occurrences: readonly PracticeOccurrence[];
    };

// Practice writing's answer as the next view state.
export const submitState = async (
  request: Promise<
    | {
        readonly evaluation: Evaluation;
        readonly naturalVersion: string | null;
        readonly occurrences: readonly PracticeOccurrence[];
        readonly status: "evaluated";
      }
    | { readonly message: string; readonly status: "failed" }
  >
): Promise<ViewState> => {
  try {
    const result = await request;
    return result.status === "failed"
      ? { errorMessage: ENRICHMENT_FAILURE_MESSAGE, kind: "editing" }
      : {
          evaluation: result.evaluation,
          kind: "result",
          naturalVersion: result.naturalVersion,
          occurrences: result.occurrences,
        };
  } catch (error) {
    return {
      ...academyFailureNotice(error, GENERIC_FAILURE_MESSAGE),
      kind: "editing",
    };
  }
};

export const PracticeWriting = ({
  articleId,
  label = "Sua resposta",
  nextStep,
  sampleLimits,
}: {
  // The Article a Leitura text is about (docs/adr/0062).
  readonly articleId?: string;
  readonly label?: string;
  // Shown after a successful Evaluation; receives the Evaluation's id.
  readonly nextStep?: {
    readonly label: string;
    readonly onClick: (evaluationId: string) => void;
  };
  // The Deploy Profile's caps, which size the sheet (docs/adr/0006).
  readonly sampleLimits: SampleLimits;
}) => {
  const { academyClient } = useRouteContext({ from: "__root__" });
  const [text, setText] = useState("");
  const [view, setView] = useState<ViewState>({ kind: "editing" });

  const handleSubmit = async () => {
    setView({ kind: "submitting" });
    setView(
      await submitState(
        academyClient.writePractice(
          text,
          articleId === undefined ? {} : { articleId }
        )
      )
    );
  };

  const handleWriteAnother = () => {
    setText("");
    setView({ kind: "editing" });
  };

  if (view.kind === "result") {
    const { evaluation } = view;
    return (
      <PracticeEvaluation
        evaluation={evaluation}
        naturalVersion={view.naturalVersion}
        occurrences={view.occurrences}
        onWriteAnother={handleWriteAnother}
        {...(nextStep === undefined
          ? {}
          : {
              nextStep: {
                label: nextStep.label,
                onClick: () => {
                  nextStep.onClick(evaluation.id);
                },
              },
            })}
      />
    );
  }

  const isSubmitting = view.kind === "submitting";

  return (
    <div className="space-y-5">
      <WritingSheet
        disabled={isSubmitting}
        label={label}
        maxLength={sampleLimits.sampleMaxCharacters}
        onChange={setText}
        placeholder="Escreva sua resposta em inglês…"
        value={text}
      />
      {view.kind === "editing" && view.keyRequired === true ? (
        <KeyNotice purpose="corrections" />
      ) : null}
      {view.kind === "editing" && view.errorMessage !== undefined ? (
        <p className="text-pen m-0 text-sm" role="alert">
          {view.errorMessage}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-4">
        <button
          className={SUBMIT_BUTTON}
          disabled={isSubmitting || text.trim().length === 0}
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
            "Avaliar"
          )}
        </button>
        {isSubmitting ? <BusyStatus steps={WRITING_STEPS} /> : null}
      </div>
    </div>
  );
};
