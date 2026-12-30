// How much of an Error Category an excerpt shows, before the Trainer reads it (docs/adr/0062). An
// Article nobody opened has no density from the Trainer, and in the local profile the one Learner
// opens them all, so without this RD-05 could never choose an unread one there.
import type { ErrorCategory } from "@grifando/contract";

import type { CategoryCounts } from "./article-ranking";

// The Trainer's scale: 0, not at all, to 10, in almost every sentence.
const MAXIMUM = 10;

// The categories a word list can find; the others wait for the Trainer.
const SIGNS: readonly (readonly [ErrorCategory, RegExp])[] = [
  ["Article", /\b(?:a|an|the)\b/iu],
  [
    "Preposition",
    /\b(?:about|at|between|by|for|from|in|into|of|on|over|through|to|under|with|within)\b/iu,
  ],
  ["Punctuation/capitalization", /[,;:]/u],
  [
    "Verb form/tense",
    /\b(?:am|are|been|can|could|did|does|had|has|have|is|may|might|must|should|was|were|will|would)\b/iu,
  ],
];

/** The categories the excerpt shows, each by the share of its sentences that show it. */
export const excerptDensity = (excerpt: string): CategoryCounts => {
  const sentences = excerpt.split(/(?<=[.!?])\s+/u);
  return Object.fromEntries(
    SIGNS.flatMap(([category, sign]) => {
      const found = sentences.filter((sentence) => sign.test(sentence)).length;
      return found === 0
        ? []
        : [[category, (found * MAXIMUM) / sentences.length]];
    })
  );
};
