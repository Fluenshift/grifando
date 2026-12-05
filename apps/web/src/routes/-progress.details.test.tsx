import type { Evaluation } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";

const longEvaluation: Evaluation = {
  band: "Natural",
  correctedText: "A long sample.",
  evaluatedAt: "2026-09-14T12:00:00.000Z",
  evaluatedEnglishWordCount: 2000,
  findings: [
    {
      category: "Spelling",
      correction: "test",
      explanation: "The letters are reversed.",
      originalText: "tset",
      severity: "Minor",
    },
  ],
  id: "long-evaluation",
  model: "openai/gpt-5.6-terra",
  originalText: "A long sample.",
  provider: "OpenRouter",
  rubricVersion: "1",
  score: 95,
  suggestions: [],
  summary: "One spelling correction in a long sample.",
  textKind: "other",
};

test("Progress shows a Finding Rate below 0.1 as <0,1", async () => {
  render(
    <RouterProvider
      router={createAppRouter({
        evaluationClient: createInMemoryEvaluationClient({
          now: () => new Date("2026-09-15T12:00:00.000Z"),
          seededEvaluations: [longEvaluation],
        }),
        history: createMemoryHistory({ initialEntries: ["/progress"] }),
      })}
    />
  );

  expect(
    await screen.findByRole("region", { name: "Resumo do período" })
  ).toHaveTextContent("<0,1 erros por 100 palavras em inglês");
});
