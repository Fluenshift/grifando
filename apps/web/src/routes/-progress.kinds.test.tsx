import type { Evaluation, TextKind } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";

import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";
import {
  PROGRESS_CLOCK,
  withinSevenDaysEvaluation,
} from "./-progress.fixtures";

// An Evaluation of one Finding on 2 September, of the given kind and length.
const ofKind = (
  id: string,
  textKind: TextKind,
  evaluatedEnglishWordCount: number
): Evaluation => ({
  ...withinSevenDaysEvaluation,
  evaluatedEnglishWordCount,
  id,
  textKind,
});

// Prompts at 1 Finding per 100 words, one issue at 2, one Other at 0.5, no pull request.
const mixedKinds = [
  ofKind("prompt-1", "prompt", 100),
  ofKind("prompt-2", "prompt", 100),
  ofKind("prompt-3", "prompt", 100),
  ofKind("issue-1", "issue", 50),
  ofKind("other-1", "other", 200),
];

const renderProgress = (initialEntry: string) => {
  const router = createAppRouter({
    evaluationClient: createInMemoryEvaluationClient({
      currentRubricVersion: "1",
      now: () => new Date(PROGRESS_CLOCK),
      seededEvaluations: mixedKinds,
    }),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  });

  render(<RouterProvider router={router} />);
};

const chart = () => screen.findByRole("figure", { name: "Por tipo de texto" });

const rows = (figure: HTMLElement) =>
  within(within(figure).getByRole("list", { name: "Tipos de texto" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

describe("Finding Rate by Text Kind (PC-06, PC-08, #403)", () => {
  test("draws one labeled bar per Text Kind with its rate and evaluation count, and an empty kind as empty", async () => {
    renderProgress("/progress?period=30-days");
    const figure = await chart();

    expect(rows(figure)).toStrictEqual([
      "Prompt13 avaliações",
      "Issue21 avaliação · poucos dados",
      "Pull requestsem avaliações",
      "Outro0,51 avaliação · poucos dados",
    ]);
    expect(figure.querySelectorAll("[data-kind-bar]")).toHaveLength(3);
  });

  test("gives the chart a text equivalent: a table of every Text Kind", async () => {
    renderProgress("/progress?period=30-days");
    const figure = await chart();
    const table = within(figure).getByRole("table", {
      name: "Taxa de erros por tipo de texto",
    });

    expect(
      within(table)
        .getAllByRole("row")
        .map((row) => row.textContent)
    ).toStrictEqual([
      "Tipo de textoErros por 100 palavrasAvaliações",
      "Prompt13",
      "Issue21",
      "Pull requestSem avaliações",
      "Outro0,51",
    ]);
  });

  test("stays the same when the Text Kind filter changes", async () => {
    const user = userEvent.setup();
    renderProgress("/progress?period=30-days");
    const before = rows(await chart());

    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Tipo de texto" }),
      "Issue"
    );

    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "Resumo do período" })
      ).toHaveTextContent("1 avaliação");
    });
    expect(rows(await chart())).toStrictEqual(before);
  });
});
