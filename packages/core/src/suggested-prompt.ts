// Suggested Prompts (docs/adr/0059): the waiting Captured Prompts in English with the most English
// words outside Protected Technical Content, which Coletados puts first. Only English prompts are
// suggested: a mixed prompt's count would include its Portuguese, and it often holds English the
// Learner pasted. Isomorphic.
import type { PromptLanguage } from "@grifando/contract";

import { findProtectedTechnicalContent } from "./protected-content";
import { countEnglishWords } from "./rubric-v1";
import { decodeUtf8, encodeUtf8 } from "./utf8";

/** How many prompts Coletados suggests at most. */
export const SUGGESTED_PROMPTS = 3;

/** The words of a text outside its Protected Technical Content. */
export const wordsOutsideProtectedContent = (text: string): number => {
  const bytes = encodeUtf8(text);
  for (const span of findProtectedTechnicalContent(text)) {
    bytes.fill(0x20, span.byteStart, span.byteEnd);
  }
  return countEnglishWords(decodeUtf8(bytes));
};

/** The prompts to suggest, most English first, the earlier in `prompts` first on a tie. */
export const suggestedPrompts = <
  P extends { readonly language: PromptLanguage; readonly text: string },
>(
  prompts: readonly P[]
): readonly P[] =>
  prompts
    .filter((prompt) => prompt.language === "en")
    .map((prompt) => ({
      prompt,
      words: wordsOutsideProtectedContent(prompt.text),
    }))
    .filter(({ words }) => words > 0)
    .toSorted((first, second) => second.words - first.words)
    .slice(0, SUGGESTED_PROMPTS)
    .map(({ prompt }) => prompt);
