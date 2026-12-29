import {
  countEnglishWords,
  proficiencyBandForScore,
  scoreEvaluation,
} from "@grifando/core/rubric-v1";
import { describe, expect, test } from "vitest";

import { SAMPLE_EVALUATION as sample } from "./sample-evaluation";

describe("the example Evaluation", () => {
  test("has the Score and the band the Rubric gives its Findings", () => {
    const score = scoreEvaluation(
      sample.evaluatedEnglishWordCount,
      sample.findings.map(({ severity }) => severity)
    );

    expect(sample.score).toBe(score);
    expect(sample.band).toBe(proficiencyBandForScore(score));
  });

  test("marks passages that are in its text, whose Corrections give the corrected text", () => {
    let corrected = sample.originalText;
    for (const { correction, originalText } of sample.findings) {
      corrected = corrected.replace(originalText, correction);
    }

    expect(corrected).toBe(sample.correctedText);
    expect(countEnglishWords(sample.originalText)).toBe(
      sample.evaluatedEnglishWordCount
    );
    expect(sample.originalText).toContain(
      sample.suggestions[0]?.originalText ?? "missing"
    );
  });
});
