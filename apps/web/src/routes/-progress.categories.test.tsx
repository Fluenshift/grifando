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

const section = () =>
  screen.findByRole("region", { name: "Categorias de erro por dia" });

const tableOf = (region: HTMLElement) =>
  within(region).getByRole("table", { name: /^Erros por categoria/u });

const rowOf = (table: HTMLElement, category: string) =>
  within(table).getByRole("row", { name: new RegExp(`^${category}:`, "u") });

// The text of a category's square on the day a column header names.
const squareOf = (table: HTMLElement, category: string, day: string) => {
  const headers = within(table).getAllByRole("columnheader");
  const column = headers.findIndex(
    (header) => header.getAttribute("aria-label") === day
  );
  const cells = within(rowOf(table, category)).getAllByRole("cell");
  // The row's header takes the first column, so a day's cell sits one to the left.
  return cells[column - 1]?.textContent;
};

describe("The category-by-day table (#403)", () => {
  test("has one column per day of the period, from the first to today, and a total", async () => {
    renderProgress("/progress?period=30-days", fiveDays);
    const table = tableOf(await section());
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.getAttribute("aria-label") ?? header.textContent);

    // Categoria, the 31 days from 4 August to 3 September, then Total.
    expect(headers).toHaveLength(33);
    expect(headers[0]).toBe("Categoria");
    expect(headers[1]).toBe("4 de ago. de 2026");
    expect(headers[31]).toBe("3 de set. de 2026");
    expect(headers[32]).toBe("Total");
    expect(
      within(table).getByRole("columnheader", { name: "25 de ago. de 2026" })
    ).toHaveTextContent(/^25$/u);
  });

  test("gives each Error Category with Findings a row, in Portuguese, most Findings first", async () => {
    renderProgress("/progress?period=30-days", fiveDays);
    const table = tableOf(await section());

    expect(
      within(table)
        .getAllByRole("rowheader")
        .map((header) => header.textContent)
    ).toStrictEqual(["Ortografia", "Artigo"]);
    expect(
      within(rowOf(table, "Artigo")).getByRole("link", {
        name: "Artigo: 3 erros",
      })
    ).toBeInTheDocument();
  });

  test("counts each day's Findings, writes 0 on a day with Evaluations but none, and hatches a day without Evaluations", async () => {
    renderProgress("/progress?period=30-days", fiveDays);
    const table = tableOf(await section());

    expect(squareOf(table, "Artigo", "25 de ago. de 2026")).toBe("2");
    expect(squareOf(table, "Ortografia", "25 de ago. de 2026")).toBe("1");
    expect(squareOf(table, "Artigo", "26 de ago. de 2026")).toBe("0");
    expect(squareOf(table, "Artigo", "28 de ago. de 2026")).toBe("0");
    expect(squareOf(table, "Artigo", "1 de set. de 2026")).toBe("1");
    expect(squareOf(table, "Artigo", "27 de ago. de 2026")).toBe(
      "sem avaliação"
    );
    expect(squareOf(table, "Artigo", "3 de set. de 2026")).toBe(
      "sem avaliação"
    );
    expect(
      within(rowOf(table, "Artigo")).getAllByRole("cell").at(-1)
    ).toHaveTextContent(/^3$/u);
    expect(
      within(rowOf(table, "Ortografia")).getAllByRole("cell").at(-1)
    ).toHaveTextContent(/^3$/u);
    // 26 of the 31 days have no Evaluation, in each of the two rows.
    expect(table.querySelectorAll("td[data-gap]")).toHaveLength(52);
  });

  test("describes the table in a sentence", async () => {
    renderProgress("/progress?period=30-days", fiveDays);

    expect(await section()).toHaveAccessibleDescription(
      "Erros em 2 categorias. 5 de 31 dias com avaliações."
    );
  });

  test("says the sample is too small with fewer than 3 days with Evaluations", async () => {
    renderProgress("/progress?period=30-days", [
      withinThirtyDaysEvaluation,
      withinSevenDaysEvaluation,
    ]);

    expect(
      within(await section()).getByText(
        "Poucos dias com avaliações para ler uma tendência."
      )
    ).toBeInTheDocument();
  });

  test("reads all history by week", async () => {
    renderProgress("/progress?period=all", fiveDays);

    const region = await screen.findByRole("region", {
      name: "Categorias de erro por semana",
    });
    expect(
      within(tableOf(region)).getByRole("columnheader", {
        name: "Semana de 24 de ago. de 2026",
      })
    ).toBeInTheDocument();
  });

  test("opens a category's evidence from its row", async () => {
    const user = userEvent.setup();
    renderProgress("/progress?period=30-days", fiveDays);

    await user.click(
      within(rowOf(tableOf(await section()), "Artigo")).getByRole("link", {
        name: "Artigo: 3 erros",
      })
    );

    const evidence = await screen.findByRole("region", { name: "Evidência" });
    await waitFor(() => {
      expect(
        within(evidence).getByRole("heading", { level: 2 })
      ).toHaveTextContent("Artigo");
    });
  });

  test("marks the selected category's row, and no other, with more than color", async () => {
    const user = userEvent.setup();
    renderProgress("/progress?period=30-days", fiveDays);

    expect(
      within(await section()).queryAllByRole("link", { current: "page" })
    ).toStrictEqual([]);

    await user.click(
      within(rowOf(tableOf(await section()), "Artigo")).getByRole("link", {
        name: "Artigo: 3 erros",
      })
    );
    await screen.findByRole("region", { name: "Evidência" });

    const table = tableOf(await section());
    await waitFor(() => {
      expect(
        within(table)
          .queryAllByRole("link", { current: "page" })
          .map((link) => link.getAttribute("aria-label"))
      ).toStrictEqual(["Artigo: 3 erros"]);
    });
    expect(
      rowOf(table, "Artigo").querySelector("[data-selection-mark]")
    ).toBeInTheDocument();
    expect(
      rowOf(table, "Ortografia").querySelector("[data-selection-mark]")
    ).not.toBeInTheDocument();
  });

  test("marks the row the address selects, even an address without the period", async () => {
    renderProgress("/progress?insight=category&category=Article", fiveDays);
    const evidence = await screen.findByRole("region", { name: "Evidência" });
    await waitFor(() => {
      expect(
        within(evidence).getByRole("heading", { level: 2 })
      ).toHaveTextContent("Artigo");
    });

    expect(
      within(tableOf(await section()))
        .queryAllByRole("link", { current: "page" })
        .map((link) => link.getAttribute("aria-label"))
    ).toStrictEqual(["Artigo: 3 erros"]);
  });

  test("draws no table when the period's Evaluations have no Findings", async () => {
    renderProgress("/progress?period=30-days", [onDay("2026-09-01", [])]);
    await screen.findByRole("figure", { name: "Taxa de erros, dia a dia" });

    expect(
      screen.queryByRole("region", { name: "Categorias de erro por dia" })
    ).not.toBeInTheDocument();
  });
});

describe("The recurring errors (#495)", () => {
  test("shows on how many days each category came back, and opens its Exercises", async () => {
    const router = renderProgress("/progress?period=30-days", [
      ...fiveDays,
      onDay("2026-08-27", ["Clarity"]),
    ]);
    const region = await screen.findByRole("region", {
      name: "Erros que mais voltam",
    });
    const rows = within(region)
      .getAllByRole("listitem")
      .map((row) => row.textContent);

    expect(rows).toStrictEqual([
      "OrtografiaTreinar3 de 6 dias · caindo",
      "ArtigoTreinar2 de 6 dias · caindo",
      // No Mistake Category rolls up to Clarity, so there is nothing to train.
      "Clareza1 de 6 dias",
    ]);
    await userEvent.click(
      within(region).getByRole("link", { name: "Treinar: Ortografia" })
    );
    await waitFor(() => {
      expect(router.state.location.href).toBe("/exercises?category=Spelling");
    });
  });
});

describe("The week's note (#501)", () => {
  test("says what rose, with the way to practise it, in any period", async () => {
    renderProgress("/progress?period=all&textKind=prompt", [
      onDay("2026-08-22", ["Article"]),
      onDay("2026-08-25", ["Article"]),
      onDay("2026-08-30", ["Spelling"]),
      onDay("2026-09-02", []),
    ]);
    const note = await screen.findByRole("region", { name: "Sua semana" });

    expect(note).toHaveTextContent(
      "O que mais caiu: Artigo, de 1 para 0 erros por 100 palavras."
    );
    expect(note).toHaveTextContent(
      "O que mais subiu: Ortografia, de 0 para 0,5 erros por 100 palavras."
    );
    expect(
      within(note).getByRole("link", { name: "Treinar isto" })
    ).toHaveAttribute("href", "/exercises?category=Spelling");
  });

  test("says when a week has too few texts", async () => {
    renderProgress("/progress", [onDay("2026-09-02", ["Article"])]);

    expect(
      await screen.findByRole("region", { name: "Sua semana" })
    ).toHaveTextContent(
      "Ainda não dá para comparar: 1 avaliação nos últimos 7 dias e 0 nos 7 anteriores."
    );
  });
});
