// The sentences to repeat aloud (docs/adr/0063, #500), to be built.
import type { Evaluation } from "@grifando/contract";

import type { EvaluationClient } from "../evaluations/evaluation-client";

export const correctedSentences = (
  evaluations: readonly Evaluation[]
): readonly string[] => evaluations.map(({ correctedText }) => correctedText);

export const loadCorrectedSentences = async (
  evaluationClient: EvaluationClient
): Promise<readonly string[]> => {
  const summaries = await evaluationClient.listEvaluations();
  return summaries.map(({ summary }) => summary);
};
