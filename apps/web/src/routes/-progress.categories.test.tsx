import type { ErrorCategory, Evaluation } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";

import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";
import {
  PROGRESS_CLOCK,
  withinSevenDaysEvaluation,
  withinThirtyDaysEvaluation,
} from "./-progress.fixtures";

// An Evaluation at noon UTC of `day`, the same day in every time zone a test runner uses, with one
// Finding per category listed.
const onDay = (
  day: string,
  categories: readonly ErrorCategory[]
): Evaluation => ({
  ...withinSevenDaysEvaluation,
  evaluatedAt: `${day}T12:00:00.000Z`,
  findings: categories.map((category, index) => ({
    category,
    correction: `fix ${index}`,
    explanation: "Fixture explanation.",
    originalText: `slip ${index}`,
    severity: "Minor",
  })),
  id: `on-${day}`,
  summary: `Evaluation of ${day}`,
});

// Five days with Evaluations; 28 August's has no Finding at all.
const fiveDays = [
  onDay("2026-08-25", ["Article", "Article", "Spelling"]),
  onDay("2026-08-26", ["Spelling"]),
  onDay("2026-08-28", []),
  onDay("2026-09-01", ["Article"]),
  onDay("2026-09-02", ["Spelling"]),
];

const renderProgress = (
  initialEntry: string,
  seededEvaluations: readonly Evaluation[]
) => {
  const router = createAppRouter({
    evaluationClient: createInMemoryEvaluationClient({
      currentRubricVersion: "1",
      now: () => new Date(PROGRESS_CLOCK),
      seededEvaluations,
    }),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  });

  render(<RouterProvider router={router} />);

  return router;
};

const chart = () =>
  screen.findByRole("figure", { name: "Error categories over time" });

const rowOf = (figure: HTMLElement, category: string) => {
  const row = within(
    within(figure).getByRole("list", { name: "Error categories" })
  )
    .getAllByRole("listitem")
    .find((item) => item.dataset.category === category);
  if (row === undefined) {
    throw new Error(`No row for ${category}`);
  }
  return row;
};

describe("Error Categories over time (PC-03, PC-06, PC-07)", () => {
  test("gives each Error Category with Findings its own labeled row, most Findings first", async () => {
    renderProgress("/progress?period=30-days", fiveDays);
    const figure = await chart();

    expect(
      within(within(figure).getByRole("list", { name: "Error categories" }))
        .getAllByRole("listitem")
        .map((item) => item.dataset.category)
    ).toStrictEqual(["Spelling", "Article"]);
    expect(rowOf(figure, "Article")).toHaveTextContent("Article3 findings");
    expect(
      within(rowOf(figure, "Article")).getByRole("link", {
        name: "Article: 3 findings",
      })
    ).toBeInTheDocument();
  });

  test("draws a bar on each day with Findings of the category, a baseline mark on a day without, and nothing on an empty day", async () => {
    renderProgress("/progress?period=30-days", fiveDays);
    const figure = await chart();
    const article = rowOf(figure, "Article");
    const spelling = rowOf(figure, "Spelling");

    expect(article.querySelectorAll("[data-category-bar]")).toHaveLength(2);
    expect(article.querySelectorAll("[data-category-zero]")).toHaveLength(3);
    expect(spelling.querySelectorAll("[data-category-bar]")).toHaveLength(3);
    expect(spelling.querySelectorAll("[data-category-zero]")).toHaveLength(2);
  });

  test("gives the chart a text equivalent: a table of each category's Findings by day", async () => {
    renderProgress("/progress?period=30-days", fiveDays);
    const figure = await chart();
    const table = within(figure).getByRole("table", {
      name: "Findings by Error Category",
    });

    expect(
      within(table).getByRole("row", { name: /^Article/u })
    ).toHaveTextContent("Article3Aug 25, 2026: 2 · Sep 1, 2026: 1");
    expect(figure).toHaveAccessibleDescription(
      "2 Error Categories have findings. 5 of 31 days have evaluations."
    );
  });

  test("says the sample is too small with fewer than 3 days with Evaluations", async () => {
    renderProgress("/progress?period=30-days", [
      withinThirtyDaysEvaluation,
      withinSevenDaysEvaluation,
    ]);
    const figure = await chart();

    expect(
      within(figure).getByText(
        "Too few days with evaluations to read a trend yet."
      )
    ).toBeInTheDocument();
  });

  test("opens a category's evidence from its row", async () => {
    const user = userEvent.setup();
    renderProgress("/progress?period=30-days", fiveDays);
    const figure = await chart();

    await user.click(
      within(rowOf(figure, "Article")).getByRole("link", {
        name: "Article: 3 findings",
      })
    );

    const evidence = await screen.findByRole("region", { name: "Evidence" });
    await waitFor(() => {
      expect(
        within(evidence).getByRole("heading", { level: 2 })
      ).toHaveTextContent("Article");
    });
  });

  test("marks the selected category's row, and no other, with more than color (PC-06)", async () => {
    const user = userEvent.setup();
    renderProgress("/progress?period=30-days", fiveDays);

    expect(
      within(await chart()).queryAllByRole("link", { current: "page" })
    ).toStrictEqual([]);

    await user.click(
      within(rowOf(await chart(), "Article")).getByRole("link", {
        name: "Article: 3 findings",
      })
    );
    const evidence = await screen.findByRole("region", { name: "Evidence" });
    await waitFor(() => {
      expect(
        within(evidence).getByRole("heading", { level: 2 })
      ).toHaveTextContent("Article");
    });

    const figure = await chart();
    expect(
      within(figure)
        .queryAllByRole("link", { current: "page" })
        .map((link) => link.getAttribute("aria-label"))
    ).toStrictEqual(["Article: 3 findings"]);
    expect(
      rowOf(figure, "Article").querySelector("[data-selection-mark]")
    ).toBeInTheDocument();
    expect(
      rowOf(figure, "Spelling").querySelector("[data-selection-mark]")
    ).not.toBeInTheDocument();
  });

  test("marks the row the address selects, even an address without the period", async () => {
    renderProgress("/progress?insight=category&category=Article", fiveDays);
    const evidence = await screen.findByRole("region", { name: "Evidence" });
    await waitFor(() => {
      expect(
        within(evidence).getByRole("heading", { level: 2 })
      ).toHaveTextContent("Article");
    });

    const figure = await chart();
    expect(
      within(figure)
        .queryAllByRole("link", { current: "page" })
        .map((link) => link.getAttribute("aria-label"))
    ).toStrictEqual(["Article: 3 findings"]);
    expect(
      rowOf(figure, "Article").querySelector("[data-selection-mark]")
    ).toBeInTheDocument();
  });

  test("draws no chart when the period's Evaluations have no Findings", async () => {
    renderProgress("/progress?period=30-days", [onDay("2026-09-01", [])]);
    await screen.findByRole("figure", { name: "Finding rate over time" });

    expect(
      screen.queryByRole("figure", { name: "Error categories over time" })
    ).not.toBeInTheDocument();
  });
});
