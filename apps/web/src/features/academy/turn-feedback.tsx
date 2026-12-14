// The feedback on one answered interview turn, on the notebook's page (docs/adr/0054, #406), in
// Portuguese (docs/adr/0048); the question and the answer stay English. Ported from Grifando
// src/components/interview/TurnFeedback.tsx (74dbb9f) onto the answer's Evaluation
// (docs/adr/0010): its summary, its corrected version when it differs from the answer, Grifando's
// natural version when it differs from the answer (docs/adr/0028), and the Overall Score with its
// band in place of Grifando's five model scores.
import type { Evaluation, InterviewTurnRef } from "@grifando/contract";
import { useId } from "react";

import { ScoreLoop } from "../../components/notebook/score";

export interface CompletedTurn {
  readonly answer: string;
  readonly evaluation: Evaluation;
  // How a fluent speaker might phrase the answer; null when the Enrichment recorded none.
  readonly naturalVersion: string | null;
  readonly question: InterviewTurnRef["question"];
}

const VERSION_HEADING = "eyebrow text-pen-green";

const VERSION_TEXT =
  "prose-serif text-ink-2 mt-1 text-[15.5px] break-words whitespace-pre-wrap";

export const TurnFeedback = ({
  index,
  turn,
}: {
  readonly index: number;
  readonly turn: CompletedTurn;
}) => {
  const { evaluation } = turn;
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="border-rule border-b pb-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Pergunta {index + 1}</p>
          <h2 className="text-heading-sm text-ink mt-1" id={titleId} lang="en">
            {turn.question}
          </h2>
        </div>
        <ScoreLoop band={evaluation.band} score={evaluation.score} />
      </div>
      <p
        className="prose-serif text-ink mt-3 text-[17px] break-words whitespace-pre-wrap"
        lang="en"
      >
        {turn.answer}
      </p>
      <p className="text-ink-2 mt-3 text-sm">{evaluation.summary}</p>
      {evaluation.correctedText === turn.answer ? null : (
        <div className="mt-4">
          <p className={VERSION_HEADING}>Versão corrigida</p>
          <p className={VERSION_TEXT} lang="en">
            {evaluation.correctedText}
          </p>
        </div>
      )}
      {turn.naturalVersion === null ||
      turn.naturalVersion === turn.answer ? null : (
        <div className="mt-4">
          <p className={VERSION_HEADING}>Versão natural</p>
          <p className={VERSION_TEXT} lang="en">
            {turn.naturalVersion}
          </p>
        </div>
      )}
    </section>
  );
};
