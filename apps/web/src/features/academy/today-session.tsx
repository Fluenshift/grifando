// The daily session: write today's challenge, then review a practice set that interleaves the
// mistakes just made with the patterns most due for review. One page, no navigation in between.
// Ported from Grifando src/components/today/TodaySession.tsx (74dbb9f). It sits on Today's left
// page, under the challenge, so the sheet does not repeat the prompt (#404).
import type { DailyChallenge, SampleLimits } from "@grifando/contract";
import { useState } from "react";

import { ExercisePractice } from "./exercise-practice";
import { PracticeWriting } from "./practice-writing";

type Step =
  | { readonly kind: "write" }
  | { readonly evaluationId: string; readonly kind: "review" };

const STEPS = ["write", "review"] as const;

export const TodaySession = ({
  challenge,
  sampleLimits,
}: {
  readonly challenge: DailyChallenge;
  readonly sampleLimits: SampleLimits;
}) => {
  const [step, setStep] = useState<Step>({ kind: "write" });

  return (
    <div className="space-y-10">
      <ol aria-label="Etapas do treino" className="flex gap-7">
        {STEPS.map((kind, index) => (
          <li
            aria-current={step.kind === kind ? "step" : undefined}
            className={`border-b-2 pb-2 text-sm ${step.kind === kind ? "border-pen text-ink" : "text-ink-3 border-transparent"}`}
            key={kind}
          >
            <span className="font-mono text-xs">{index + 1}</span>{" "}
            {kind === "write" ? "Escrever" : "Revisar"}
          </li>
        ))}
      </ol>

      {step.kind === "write" ? (
        <PracticeWriting
          initialPracticePrompt={challenge}
          promptShown
          sampleLimits={sampleLimits}
          nextStep={{
            label: "Ir para a revisão",
            onClick: (evaluationId) => {
              setStep({ evaluationId, kind: "review" });
            },
          }}
        />
      ) : (
        <ExercisePractice afterEvaluationId={step.evaluationId} />
      )}
    </div>
  );
};
