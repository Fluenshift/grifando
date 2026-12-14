// The daily session: write today's challenge, then review a practice set that interleaves the
// mistakes just made with the patterns most due for review. One page, no navigation in between.
// Ported from Grifando src/components/today/TodaySession.tsx (74dbb9f). It lays Today's notebook
// (#404): the challenge and the session on the left page, so the sheet does not repeat the
// prompt, and the Treino on the right page. During the review the right page takes the
// Exercise's notes instead: the review practices the patterns most due, whose corrections the
// Treino lists under Para revisar, and an Exercise never shows its answer before an Attempt
// (AR-09, #428).
import type { DailyChallenge, SampleLimits } from "@grifando/contract";
import { useId, useState } from "react";
import type { ReactNode } from "react";

import { Page, Spread } from "../../components/notebook/spread";
import { ExerciseNotes } from "./exercise-notes";
import { ExerciseWorksheet, useExercisePractice } from "./exercise-practice";
import { PracticeWriting } from "./practice-writing";
import { TreinoDateline, TreinoRightPage } from "./treino-notebook";
import type { Treino } from "./treino-notebook";

type Step =
  | { readonly kind: "write" }
  | { readonly evaluationId: string; readonly kind: "review" };

const STEPS = ["write", "review"] as const;

// Today's left page: the challenge, the session's steps and the current step under them.
const ChallengePage = ({
  challenge,
  children,
  step,
}: {
  readonly challenge: DailyChallenge;
  readonly children: ReactNode;
  readonly step: Step["kind"];
}) => {
  const headingId = useId();

  return (
    <Page aria-labelledby={headingId} className="min-w-0" side="left">
      <TreinoDateline />
      <h1 className="text-heading text-ink mt-1" id={headingId}>
        Desafio de hoje
      </h1>
      <p
        className="prose-serif text-ink mt-4 mb-6 text-[19px] leading-[1.65]"
        lang="en"
      >
        {challenge.promptText}
      </p>
      <div className="space-y-10">
        <ol aria-label="Etapas do treino" className="flex gap-7">
          {STEPS.map((kind, index) => (
            <li
              aria-current={step === kind ? "step" : undefined}
              className={`border-b-2 pb-2 text-sm ${step === kind ? "border-pen text-ink" : "text-ink-3 border-transparent"}`}
              key={kind}
            >
              <span className="font-mono text-xs">{index + 1}</span>{" "}
              {kind === "write" ? "Escrever" : "Revisar"}
            </li>
          ))}
        </ol>
        {children}
      </div>
    </Page>
  );
};

// The review: the worksheet under the challenge, and the Exercise's notes on the right page.
const TodayReview = ({
  challenge,
  evaluationId,
}: {
  readonly challenge: DailyChallenge;
  readonly evaluationId: string;
}) => {
  const practice = useExercisePractice(evaluationId);

  return (
    <Spread
      left={
        <ChallengePage challenge={challenge} step="review">
          <ExerciseWorksheet practice={practice} title="h2" />
        </ChallengePage>
      }
      right={<ExerciseNotes practice={practice} />}
    />
  );
};

export const TodaySession = ({
  challenge,
  sampleLimits,
  treino,
}: {
  readonly challenge: DailyChallenge;
  readonly sampleLimits: SampleLimits;
  readonly treino: Treino;
}) => {
  const [step, setStep] = useState<Step>({ kind: "write" });

  return step.kind === "write" ? (
    <Spread
      left={
        <ChallengePage challenge={challenge} step="write">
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
        </ChallengePage>
      }
      right={<TreinoRightPage treino={treino} />}
    />
  ) : (
    <TodayReview challenge={challenge} evaluationId={step.evaluationId} />
  );
};
