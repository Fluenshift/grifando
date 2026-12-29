import type { Evaluation } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";

import type { EvaluationClient } from "../features/evaluations/evaluation-client";
import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";
import {
  PROGRESS_CLOCK,
  olderHistoryEvaluation,
  withinSevenDaysEvaluation,
  withinThirtyDaysEvaluation,
} from "./-progress.fixtures";

// An Evaluation with one Finding at noon UTC of `day`, which is the same day in every time zone
// a test runner uses (UTC−11 to UTC+11).
const onDay = (day: string, evaluatedEnglishWordCount: number): Evaluation => ({
  ...withinSevenDaysEvaluation,
  evaluatedAt: `${day}T12:00:00.000Z`,
  evaluatedEnglishWordCount,
  id: `on-${day}`,
  summary: `Evaluation of ${day}`,
});

// Five days with Evaluations across ten: 27, 29, 30 and 31 August have none.
const tenDays = [
  onDay("2026-08-25", 50),
  onDay("2026-08-26", 100),
  onDay("2026-08-28", 100),
  onDay("2026-09-01", 200),
  onDay("2026-09-02", 100),
];

const renderProgress = (
  initialEntry: string,
  seededEvaluations: readonly Evaluation[],
  wrap: (client: EvaluationClient) => EvaluationClient = (client) => client
) => {
  const router = createAppRouter({
    evaluationClient: wrap(
      createInMemoryEvaluationClient({
        currentRubricVersion: "1",
        now: () => new Date(PROGRESS_CLOCK),
        seededEvaluations,
      })
    ),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  });

  render(<RouterProvider router={router} />);

  return router;
};

const trend = () =>
  screen.findByRole("figure", { name: "Taxa de erros, dia a dia" });

describe("The Finding Rate trend (PC-05, PC-06, PC-07, #403)", () => {
  test("draws a point per day with Evaluations and breaks the line at days without", async () => {
    renderProgress("/progress?period=30-days", tenDays);
    const chart = await trend();

    expect(
      within(chart)
        .getAllByRole("link")
        .map((point) => point.getAttribute("aria-label"))
    ).toStrictEqual([
      "25 de ago. de 2026: 2 erros por 100 palavras, 1 avaliação",
      "26 de ago. de 2026: 1 erro por 100 palavras, 1 avaliação",
      "28 de ago. de 2026: 1 erro por 100 palavras, 1 avaliação",
      "1 de set. de 2026: 0,5 erro por 100 palavras, 1 avaliação",
      "2 de set. de 2026: 1 erro por 100 palavras, 1 avaliação",
    ]);
    // 25–26 August and 1–2 September join; 28 August stands alone between empty days.
    expect(chart.querySelectorAll("[data-trend-line]")).toHaveLength(2);
    expect(within(chart).queryByText(/poucos dias/iu)).not.toBeInTheDocument();
  });

  test("gives the chart a text equivalent: a summary sentence and a table of every day", async () => {
    renderProgress("/progress?period=30-days", tenDays);
    const chart = await trend();

    expect(chart).toHaveAccessibleDescription(
      "5 de 31 dias com avaliações. A taxa foi de 2 erros por 100 palavras em 25 de ago. de 2026 e de 1 em 2 de set. de 2026."
    );
    const table = within(chart).getByRole("table", {
      name: "Taxa de erros por dia",
    });
    const rows = within(table).getAllByRole("row");
    // A header row, then one row per day of the period, oldest first.
    expect(rows).toHaveLength(32);
    expect(rows[1]).toHaveTextContent("4 de ago. de 2026Sem avaliações");
    expect(
      within(table).getByRole("row", { name: /25 de ago\. de 2026/u })
    ).toHaveTextContent("25 de ago. de 202621");
  });

  test("says the sample is too small with fewer than 3 days with Evaluations, and still shows them", async () => {
    renderProgress("/progress?period=30-days", [
      withinThirtyDaysEvaluation,
      withinSevenDaysEvaluation,
    ]);
    const chart = await trend();

    expect(within(chart).getAllByRole("link")).toHaveLength(2);
    expect(
      within(chart).getByText(
        "Poucos dias com avaliações para ler uma tendência."
      )
    ).toBeInTheDocument();
    expect(chart).not.toHaveAccessibleDescription(/improv/iu);
  });

  test("lists a point's Evaluations when the Learner selects it", async () => {
    const user = userEvent.setup();
    const router = renderProgress("/progress?period=30-days", tenDays);
    const chart = await trend();

    await user.click(
      within(chart).getByRole("link", { name: /^1 de set\. de 2026:/u })
    );

    const evidence = await screen.findByRole("region", { name: "Evidência" });
    await waitFor(() => {
      expect(
        within(evidence).getByRole("heading", { level: 2 })
      ).toHaveTextContent("1 de set. de 2026");
    });
    expect(
      within(within(evidence).getByRole("list", { name: "Avaliações" }))
        .getAllByRole("listitem")
        .map((item) => within(item).getByText(/^Evaluation of/u).textContent)
    ).toStrictEqual(["Evaluation of 2026-09-01"]);
    expect(router.state.location.search).toMatchObject({
      insight: "bucket",
      period: "30-days",
    });
  });

  test("marks the selected point, and no other, with more than color (PC-06)", async () => {
    const user = userEvent.setup();
    renderProgress("/progress?period=30-days", tenDays);

    expect(
      within(await trend()).queryAllByRole("link", { current: "page" })
    ).toStrictEqual([]);

    await user.click(
      within(await trend()).getByRole("link", { name: /^1 de set\. de 2026:/u })
    );
    const evidence = await screen.findByRole("region", { name: "Evidência" });
    await waitFor(() => {
      expect(
        within(evidence).getByRole("heading", { level: 2 })
      ).toHaveTextContent("1 de set. de 2026");
    });

    const chart = await trend();
    expect(
      within(chart)
        .queryAllByRole("link", { current: "page" })
        .map((point) => point.getAttribute("aria-label"))
    ).toStrictEqual([
      "1 de set. de 2026: 0,5 erro por 100 palavras, 1 avaliação",
    ]);
    expect(
      within(chart)
        .getAllByRole("link")
        .filter((point) => point.querySelector("[data-selection-mark]"))
        .map((point) => point.getAttribute("aria-label"))
    ).toStrictEqual([
      "1 de set. de 2026: 0,5 erro por 100 palavras, 1 avaliação",
    ]);
  });

  test("marks the point the address selects, even an address without the period", async () => {
    const router = renderProgress("/progress?period=30-days", tenDays);
    const href = within(await trend())
      .getByRole("link", { name: /^1 de set\. de 2026:/u })
      .getAttribute("href");
    const selected = new URL(href ?? "", "http://localhost").searchParams;

    await router.navigate({
      search: {
        from: selected.get("from") ?? undefined,
        insight: "bucket",
        to: selected.get("to") ?? undefined,
      },
      to: "/progress",
    });
    const evidence = await screen.findByRole("region", { name: "Evidência" });
    await waitFor(() => {
      expect(
        within(evidence).getByRole("heading", { level: 2 })
      ).toHaveTextContent("1 de set. de 2026");
    });

    expect(
      within(await trend())
        .queryAllByRole("link", { current: "page" })
        .map((point) => point.getAttribute("aria-label"))
    ).toStrictEqual([
      "1 de set. de 2026: 0,5 erro por 100 palavras, 1 avaliação",
    ]);
  });

  test("reads all history by week", async () => {
    renderProgress("/progress?period=all", [
      olderHistoryEvaluation,
      ...tenDays,
    ]);
    const chart = await screen.findByRole("figure", {
      name: "Taxa de erros, semana a semana",
    });

    expect(
      within(chart).getByRole("table", { name: "Taxa de erros por semana" })
    ).toBeInTheDocument();
    expect(
      within(chart)
        .getAllByRole("link")
        .map((point) => point.getAttribute("aria-label"))
    ).toContain(
      "Semana de 24 de ago. de 2026: 1,2 erro por 100 palavras, 3 avaliações"
    );
  });

  test("asks for Progress in the browser's time zone (PC-01)", async () => {
    const asked: unknown[] = [];
    renderProgress("/progress?period=7-days", tenDays, (client) => ({
      ...client,
      getProgressSummary: (options) => {
        asked.push(options.timeZone);
        return client.getProgressSummary(options);
      },
    }));
    await trend();

    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    // The period's series, and the 14 days of the week's note (#501).
    expect(asked).toStrictEqual([timeZone, timeZone]);
  });

  test("draws no trend for a period without Evaluations", async () => {
    renderProgress("/progress?period=7-days", [olderHistoryEvaluation]);
    await screen.findByRole("heading", { level: 1, name: "Progresso" });

    expect(
      screen.queryByRole("figure", { name: "Taxa de erros, dia a dia" })
    ).not.toBeInTheDocument();
  });
});
