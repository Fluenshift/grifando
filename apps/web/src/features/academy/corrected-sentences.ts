// The sentences to repeat aloud (docs/adr/0063, #500): from the Learner's newest Evaluations, each
// corrected sentence that holds one of its Corrections, short enough to say in one breath.
import type { Evaluation } from "@grifando/contract";

import type { EvaluationClient } from "../evaluations/evaluation-client";

const EVALUATIONS_READ = 10;
const SENTENCES_SHOWN = 8;
const MINIMUM_WORDS = 3;
const MAXIMUM_WORDS = 30;

const sentencesOf = (text: string) =>
  text.split(/(?<=[.!?])\s+|\n+/u).map((sentence) => sentence.trim());

/** At most eight sentences, in the order of the Evaluations given, none twice. */
export const correctedSentences = (
  evaluations: readonly Evaluation[]
): readonly string[] => {
  const sentences = evaluations.flatMap(({ correctedText, findings }) =>
    sentencesOf(correctedText).filter((sentence) => {
      const words = sentence.split(/\s+/u).length;
      return (
        words >= MINIMUM_WORDS &&
        words <= MAXIMUM_WORDS &&
        findings.some(
          ({ correction }) =>
            correction.trim().length > 0 && sentence.includes(correction.trim())
        )
      );
    })
  );
  return [...new Set(sentences)].slice(0, SENTENCES_SHOWN);
};

export const loadCorrectedSentences = async (
  evaluationClient: EvaluationClient
): Promise<readonly string[]> => {
  const summaries = await evaluationClient.listEvaluations();
  const evaluations = await Promise.all(
    summaries
      .filter(({ findingCount }) => findingCount > 0)
      .slice(0, EVALUATIONS_READ)
      .map(({ id }) => evaluationClient.getEvaluation(id))
  );
  return correctedSentences(
    evaluations.filter((evaluation) => evaluation !== null)
  );
};
