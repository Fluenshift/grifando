import { describe, expect, it } from "vitest";

import {
  suggestedPrompts,
  wordsOutsideProtectedContent,
} from "./suggested-prompt";

const CODE_QUESTION = [
  "Why does this fail? It should return the value:",
  "```ts",
  "export const computeTheTotalAmountForEveryCustomerOrder = (orders) => orders.reduce((total, order) => total + order.amount, 0);",
  "const unusedVariableNameNumberOne = computeTheTotalAmountForEveryCustomerOrder([]);",
  "```",
].join("\n");

const english = (text: string) => ({ language: "en" as const, text });

describe("wordsOutsideProtectedContent", () => {
  it("counts the words of plain text", () => {
    expect(wordsOutsideProtectedContent("Please fix the failing test.")).toBe(
      5
    );
  });

  it("leaves out the words of a code block", () => {
    expect(wordsOutsideProtectedContent(CODE_QUESTION)).toBe(9);
  });
});

describe("suggestedPrompts", () => {
  it("suggests the three English prompts with the most words outside Protected Technical Content, most first", () => {
    const prompts = [
      english(
        "Please fix the failing test and tell me which assertion broke first."
      ),
      english(
        "Please explain why the build fails on CI and what the logs say about it."
      ),
      english("Can you review this change and tell me if the naming is clear?"),
      english(CODE_QUESTION),
    ];

    expect(suggestedPrompts(prompts)).toStrictEqual([
      prompts[1],
      prompts[2],
      prompts[0],
    ]);
  });

  it("keeps the earlier prompt first on a tie", () => {
    const prompts = [
      english("Please fix test number two and explain why."),
      english("Please fix test number one and explain why."),
    ];

    expect(suggestedPrompts(prompts)).toStrictEqual(prompts);
  });

  it("suggests no prompt that is not in English, however long", () => {
    expect(
      suggestedPrompts([
        {
          language: "mixed",
          text: "rode o build e depois see if the tests pass and tell me what broke in the pipeline today",
        },
        { language: "unknown", text: "refactor src/app.ts handler now please" },
        {
          language: "pt",
          text: "Corrige o teste que está falhando por favor.",
        },
      ])
    ).toStrictEqual([]);
  });

  it("suggests no prompt whose words all sit in code", () => {
    expect(
      suggestedPrompts([
        english(
          "```ts\n// the value is the one we want\nconst value = 1;\n```"
        ),
      ])
    ).toStrictEqual([]);
  });
});
