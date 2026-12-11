import { ExerciseType, MistakeCategory } from "@grifando/contract";
import { describe, expect, it } from "vitest";

import {
  buildExerciseGenerationSystemPrompt,
  buildExerciseGenerationUserMessage,
} from "./exercise-generation";

// ADR 0048, decisions 2 and 3: the rule's explanation is Brazilian Portuguese, and the Exercise
// itself stays English, but for a translation's Portuguese source sentence.
describe("buildExerciseGenerationSystemPrompt", () => {
  it("asks for each rule's explanation in Brazilian Portuguese", () => {
    expect(buildExerciseGenerationSystemPrompt()).toContain(
      "Write the explanation in Brazilian Portuguese (pt-BR), the learner's language, quoting English words and examples in English."
    );
  });

  it("keeps the exercise itself in English, and a translation's source in Portuguese", () => {
    const prompt = buildExerciseGenerationSystemPrompt();

    expect(prompt).toContain(
      "Write the rest of each exercise in English, since English is what the learner practices: the instruction, the sentences, the options and the acceptable answers."
    );
    expect(prompt).toContain(
      "The one exception is a TRANSLATION's sourceText, which is Portuguese."
    );
  });
});

describe("buildExerciseGenerationUserMessage", () => {
  it("includes every target's type, category, and example", () => {
    const message = buildExerciseGenerationUserMessage([
      {
        type: ExerciseType.MULTIPLE_CHOICE,
        category: MistakeCategory.PREPOSITIONS,
        exampleOriginal: "I depend of this library.",
        exampleCorrection: "I depend on this library.",
        difficulty: 3,
      },
      {
        type: ExerciseType.FILL_BLANK,
        category: MistakeCategory.VERB_TENSE,
        exampleOriginal: "difficulty to understand",
        exampleCorrection: "difficulty understanding",
        difficulty: 3,
      },
    ]);

    expect(message).toContain("MULTIPLE_CHOICE");
    expect(message).toContain("PREPOSITIONS");
    expect(message).toContain("I depend of this library.");
    expect(message).toContain("FILL_BLANK");
    expect(message).toContain("VERB_TENSE");
    expect(message).toContain("Difficulty: 3/5");
  });

  it("numbers targets in order", () => {
    const message = buildExerciseGenerationUserMessage([
      {
        type: ExerciseType.REWRITE,
        category: MistakeCategory.ARTICLES,
        exampleOriginal: "a",
        exampleCorrection: "b",
        difficulty: 3,
      },
      {
        type: ExerciseType.TRANSLATION,
        category: MistakeCategory.ARTICLES,
        exampleOriginal: "c",
        exampleCorrection: "d",
        difficulty: 3,
      },
    ]);

    expect(message.indexOf("1. Type: REWRITE")).toBeLessThan(
      message.indexOf("2. Type: TRANSLATION")
    );
  });
});
