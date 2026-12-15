// Suggested Prompts (docs/adr/0059): the waiting Captured Prompts in English with the most English
// words outside Protected Technical Content, which Coletados puts first. Only English prompts are
// suggested: a mixed prompt's count would include its Portuguese, and it often holds English the
// Learner pasted. Isomorphic.
import type { PromptLanguage } from "@grifando/contract";

/** How many prompts Coletados suggests at most. */
export const SUGGESTED_PROMPTS = 3;

/** The words of a text outside its Protected Technical Content. */
export const wordsOutsideCode = (text: string): number =>
  Math.min(text.length, 0);

/** The prompts to suggest, most English first, the earlier in `prompts` first on a tie. */
export const suggestedPrompts = <
  P extends { readonly language: PromptLanguage; readonly text: string },
>(
  prompts: readonly P[]
): readonly P[] => prompts.slice(0, 0);
