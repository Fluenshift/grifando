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

const chart = () =>
  screen.findByRole("figure", { name: "Finding rate by Text Kind" });

const rows = (figure: HTMLElement) =>
  within(within(figure).getByRole("list", { name: "Text Kinds" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

describe("Finding Rate by Text Kind (PC-06, PC-08)", () => {
  test("draws one labeled bar per Text Kind with its rate and evaluation count, and an empty kind as empty", async () => {
    renderProgress("/progress?period=30-days");
    const figure = await chart();

    expect(rows(figure)).toStrictEqual([
      "Prompt to an AI1 per 100 words · 3 evaluations",
      "GitHub issue2 per 100 words · 1 evaluation · few evaluations",
      "Pull request descriptionNo evaluations",
      "Other0.5 per 100 words · 1 evaluation · few evaluations",
    ]);
    expect(figure.querySelectorAll("[data-kind-bar]")).toHaveLength(3);
  });

  test("gives the chart a text equivalent: a table of every Text Kind", async () => {
    renderProgress("/progress?period=30-days");
    const figure = await chart();
    const table = within(figure).getByRole("table", {
      name: "Finding rate by Text Kind",
    });

    expect(
      within(table)
        .getAllByRole("row")
        .map((row) => row.textContent)
    ).toStrictEqual([
      "Text KindFindings per 100 wordsEvaluations",
      "Prompt to an AI13",
      "GitHub issue21",
      "Pull request descriptionNo evaluations",
      "Other0.51",
    ]);
  });

  test("stays the same when the Text Kind filter changes", async () => {
    const user = userEvent.setup();
    renderProgress("/progress?period=30-days");
    const before = rows(await chart());

    await user.click(
      within(
        await screen.findByRole("navigation", { name: "Text Kind" })
      ).getByRole("link", { name: "GitHub issue" })
    );

    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "Period summary" })
      ).toHaveTextContent("1 evaluation");
    });
    expect(rows(await chart())).toStrictEqual(before);
  });
});
