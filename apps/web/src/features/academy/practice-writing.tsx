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
  TechnicalCategory,
} from "@grifando/contract";
import { cn } from "@grifando/ui/utils";
import { useRouteContext } from "@tanstack/react-router";
import { useState } from "react";

import { isKeyRequired } from "./academy-client";
import { academyFailureMessage } from "./academy-failure";
import { BusyStatus, ButtonSpinner, WRITING_STEPS } from "./busy-status";
import { KeyRequiredNotice } from "./key-required-notice";
import { PracticeEvaluation } from "./practice-evaluation";
import { BUTTON } from "./treino-notebook";
import { WritingSheet } from "./writing-sheet";

const GENERIC_FAILURE_MESSAGE =
  "Não deu para avaliar este texto agora. Seu texto continua aqui.";

// The Evaluation was saved but the Enrichment failed (docs/adr/0026): the text can go again.
const ENRICHMENT_FAILURE_MESSAGE =
  "Não deu para analisar este texto agora. Seu texto continua aqui: tente de novo.";

export type InitialPracticePrompt =
  | { readonly promptText: string; readonly promptType: "DAILY_CHALLENGE" }
  | {
      readonly promptText: string;
      readonly promptType: "TECHNICAL";
      readonly technicalCategory: TechnicalCategory;
    };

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
    return isKeyRequired(error)
      ? { keyRequired: true, kind: "editing" }
      : {
          errorMessage: academyFailureMessage(error, GENERIC_FAILURE_MESSAGE),
          kind: "editing",
        };
  }
};

export const PracticeWriting = ({
  nextStep,
  sampleLimits,
}: {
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
    setView(await submitState(academyClient.writePractice(text)));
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
        label="Sua resposta"
        maxLength={sampleLimits.sampleMaxCharacters}
        onChange={setText}
        placeholder="Escreva sua resposta em inglês…"
        value={text}
      />
      {view.kind === "editing" && view.keyRequired === true ? (
        <KeyRequiredNotice />
      ) : null}
      {view.kind === "editing" && view.errorMessage !== undefined ? (
        <p className="text-pen m-0 text-sm" role="alert">
          {view.errorMessage}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-4">
        <button
          className={cn(
            BUTTON,
            "cursor-pointer items-center gap-2 disabled:cursor-not-allowed disabled:opacity-55"
          )}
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
