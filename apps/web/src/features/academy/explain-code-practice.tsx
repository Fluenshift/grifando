// Explicar código: a snippet and the Learner's explanation of it, in English, on the Treino
// notebook's page (docs/adr/0054, #406). Ported from Grifando
// src/components/writing/ExplainCodeCoach.tsx (74dbb9f): the explanation goes to practice writing
// with the snippet, which only the Trainer receives (docs/adr/0038), and no failed session is
// retried, as on /write (docs/adr/0024). The Deploy Profile's caps size both sheets
// (docs/adr/0006).
import type { SampleLimits } from "@grifando/contract";
import { cn } from "@grifando/ui/utils";
import { useRouteContext } from "@tanstack/react-router";
import { useState } from "react";

import { BusyStatus, ButtonSpinner, WRITING_STEPS } from "./busy-status";
import { KeyRequiredNotice } from "./key-required-notice";
import { PracticeEvaluation } from "./practice-evaluation";
import { submitState } from "./practice-writing";
import type { ViewState } from "./practice-writing";
import { BUTTON } from "./treino-notebook";
import { WritingSheet } from "./writing-sheet";

export const ExplainCodePractice = ({
  sampleLimits,
}: {
  readonly sampleLimits: SampleLimits;
}) => {
  const { academyClient } = useRouteContext({ from: "__root__" });
  const [code, setCode] = useState("");
  const [text, setText] = useState("");
  const [view, setView] = useState<ViewState>({ kind: "editing" });

  const handleSubmit = async () => {
    setView({ kind: "submitting" });
    setView(await submitState(academyClient.writePractice(text, code)));
  };

  const handleWriteAnother = () => {
    setCode("");
    setText("");
    setView({ kind: "editing" });
  };

  if (view.kind === "result") {
    return (
      <PracticeEvaluation
        evaluation={view.evaluation}
        naturalVersion={view.naturalVersion}
        occurrences={view.occurrences}
        onWriteAnother={handleWriteAnother}
      />
    );
  }

  const isSubmitting = view.kind === "submitting";
  const canSubmit = code.trim().length > 0 && text.trim().length > 0;

  return (
    <div className="space-y-6">
      <WritingSheet
        disabled={isSubmitting}
        label="Trecho de código"
        maxLength={sampleLimits.codeMaxCharacters}
        minHeight="min-h-[140px]"
        onChange={setCode}
        placeholder="export async function registerUser(...) { ... }"
        value={code}
        variant="code"
      />
      <WritingSheet
        disabled={isSubmitting}
        label="Sua explicação, em inglês"
        maxLength={sampleLimits.sampleMaxCharacters}
        minHeight="min-h-[175px]"
        onChange={setText}
        placeholder="This function checks whether..."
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
          disabled={isSubmitting || !canSubmit}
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
