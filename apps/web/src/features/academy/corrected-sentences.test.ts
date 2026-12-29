import type { Evaluation } from "@grifando/contract";
import { describe, expect, test } from "vitest";

import { correctedSentences } from "./corrected-sentences";

const evaluation = (
  correctedText: string,
  corrections: readonly string[]
): Evaluation => ({
  band: "Clear",
  correctedText,
  evaluatedAt: "2026-12-29T12:00:00.000Z",
  evaluatedEnglishWordCount: 10,
  findings: corrections.map((correction) => ({
    category: "Other",
    correction,
    explanation: "Exemplo.",
    originalText: "x",
    severity: "Minor",
  })),
  id: "evaluation",
  model: "m",
  originalText: "x",
  provider: "p",
  rubricVersion: "1",
  score: 80,
  suggestions: [],
  summary: "s",
  textKind: "other",
});

describe("correctedSentences", () => {
  test("keeps the sentences a Correction touched, once each, and leaves out the others", () => {
    expect(
      correctedSentences([
        evaluation(
          "The app depends on v1.2 now. Nothing changed here at all.\nI went home early!",
          ["depends on", "went"]
        ),
        evaluation("I went home early!", ["went"]),
      ])
    ).toStrictEqual(["The app depends on v1.2 now.", "I went home early!"]);
  });

  test("leaves out what is too short or too long to repeat, and a deletion's empty Correction", () => {
    expect(
      correctedSentences([
        evaluation("Fixed it.", ["Fixed"]),
        evaluation(`${"word ".repeat(31)}fixed.`, ["fixed"]),
        evaluation("This one lost a word.", [""]),
      ])
    ).toStrictEqual([]);
  });

  test("shows eight at most", () => {
    const text = Array.from(
      { length: 12 },
      (_, index) => `Sentence number ${index} works.`
    ).join(" ");

    expect(correctedSentences([evaluation(text, ["works"])])).toHaveLength(8);
  });
});
