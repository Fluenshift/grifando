import type { Evaluation, ProficiencyBand } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";

import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import type { InMemoryEvaluationScenario } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";

const FINDING = {
  category: "Spelling",
  correction: "test",
  explanation: "As letras estão trocadas.",
  originalText: "tset",
  severity: "Minor",
} as const;

const evaluationFixture = ({
  band,
  evaluatedAt,
  findingCount = 0,
  id,
  score,
  summary,
  words = 2,
}: {
  band: ProficiencyBand;
  evaluatedAt: string;
  findingCount?: number;
  id: string;
  score: number;
  summary: string;
  words?: number;
}): Evaluation => ({
  band,
  correctedText: "Corrected writing.",
  evaluatedAt,
  evaluatedEnglishWordCount: words,
  findings: Array.from({ length: findingCount }, () => FINDING),
  id,
  model: "fixture-model",
  originalText: "Original writing.",
  provider: "Fixture provider",
  rubricVersion: "1",
  score,
  suggestions: [],
  summary,
  textKind: "other",
});

// Each term of a row's details with its definition.
const detailsOf = (row: HTMLElement) =>
  Object.fromEntries(
    within(row)
      .getAllByRole("term")
      .map((term) => [term.textContent, term.nextElementSibling?.textContent])
  );

const renderHistory = (seededEvaluations: Evaluation[] = []) => {
  const router = createAppRouter({
    evaluationClient: createInMemoryEvaluationClient({ seededEvaluations }),
    history: createMemoryHistory({ initialEntries: ["/evaluations"] }),
  });
  render(<RouterProvider router={router} />);
};

const createdScenario = (summary: string): InMemoryEvaluationScenario => ({
  correctedText: { kind: "submitted-writing" },
  detail: {
    band: "Natural",
    evaluatedAt: "2026-09-03T12:00:00.000Z",
    evaluatedEnglishWordCount: 3,
    findings: [],
    model: "fixture-model",
    provider: "Fixture provider",
    rubricVersion: "1",
    score: 100,
    suggestions: [],
    summary,
  },
  kind: "created",
});

describe("History", () => {
  test("empty history points the Learner to their first Evaluation", async () => {
    renderHistory();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Histórico" })
    ).toBeInTheDocument();
    expect(screen.getByText("Nenhuma avaliação ainda.")).toBeInTheDocument();
    expect(
      screen.getByText("Avalie um texto para começar o seu histórico.")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Escrever um texto" })
    ).toHaveAttribute("href", "/");
    expect(
      screen.queryByRole("group", { name: "Tipo de texto" })
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Histórico" })).toHaveAttribute(
      "href",
      "/evaluations"
    );
  });

  test("lists every Evaluation newest first, one line each, in Portuguese", async () => {
    renderHistory([
      evaluationFixture({
        band: "Clear",
        evaluatedAt: "2026-08-30T12:00:00.000Z",
        id: "older-evaluation",
        score: 80,
        summary: "Older summary",
      }),
      evaluationFixture({
        band: "Natural",
        evaluatedAt: "2026-09-02T12:00:00.000Z",
        findingCount: 1,
        id: "newest-evaluation",
        score: 91,
        summary: "Newest summary",
        words: 40,
      }),
    ]);

    const history = await screen.findByRole("list", { name: "Avaliações" });
    const rows = within(history).getAllByRole("listitem");
    const [newestRow] = rows;
    if (newestRow === undefined) {
      throw new Error("History lists no Evaluation");
    }

    expect(
      rows.map((row) => within(row).getByRole("heading").textContent)
    ).toEqual(["Newest summary", "Older summary"]);
    expect(newestRow).toHaveTextContent("2 de set. de 2026");
    expect(detailsOf(newestRow)).toMatchObject({
      "Taxa de erros": "2,5 erros por 100 palavras",
      "Tipo de texto": "Outro",
    });
    expect(
      within(newestRow).getByText("Nota 91 de 100, faixa Natural")
    ).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent("0 erros por 100 palavras");
    expect(screen.getByText("2 avaliações")).toBeInTheDocument();
    expect(
      screen.queryByText("Nenhuma avaliação ainda.")
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Domínio|Fixação/u)).not.toBeInTheDocument();
  });

  test("names each row's Text Kind, Outro for an Evaluation stored before Text Kinds (TK-06), English words in lang en", async () => {
    const pullRequest: Evaluation = {
      ...evaluationFixture({
        band: "Clear",
        evaluatedAt: "2026-09-02T12:00:00.000Z",
        id: "pull-request-evaluation",
        score: 80,
        summary: "Pull request summary",
      }),
      textKind: "pull-request",
    };
    // The server reads an Evaluation stored before Text Kinds as other (TK-04).
    const storedBefore = evaluationFixture({
      band: "Natural",
      evaluatedAt: "2026-08-30T12:00:00.000Z",
      id: "stored-before-evaluation",
      score: 91,
      summary: "Stored before summary",
    });
    renderHistory([storedBefore, pullRequest]);
    const history = await screen.findByRole("list", { name: "Avaliações" });

    expect(
      within(history).getAllByRole("listitem").map(detailsOf)
    ).toMatchObject([
      { "Tipo de texto": "Pull request" },
      { "Tipo de texto": "Outro" },
    ]);
    expect(within(history).getByText("Pull request")).toHaveAttribute(
      "lang",
      "en"
    );
  });

  test("the Text Kind filter keeps only that kind, and Todos brings the rest back", async () => {
    const user = userEvent.setup();
    const issue: Evaluation = {
      ...evaluationFixture({
        band: "Clear",
        evaluatedAt: "2026-09-02T12:00:00.000Z",
        id: "issue-evaluation",
        score: 80,
        summary: "Issue summary",
      }),
      textKind: "issue",
    };
    renderHistory([
      evaluationFixture({
        band: "Natural",
        evaluatedAt: "2026-08-30T12:00:00.000Z",
        id: "other-evaluation",
        score: 91,
        summary: "Other summary",
      }),
      issue,
    ]);

    const filter = await screen.findByRole("group", { name: "Tipo de texto" });
    expect(within(filter).getByRole("radio", { name: "Todos" })).toBeChecked();

    await user.click(within(filter).getByRole("radio", { name: "Issue" }));
    const filtered = screen.getByRole("list", { name: "Avaliações" });
    expect(
      within(filtered)
        .getAllByRole("listitem")
        .map((row) => within(row).getByRole("heading").textContent)
    ).toEqual(["Issue summary"]);
    expect(screen.getByText("1 avaliação")).toBeInTheDocument();

    await user.click(within(filter).getByRole("radio", { name: "Prompt" }));
    expect(
      screen.getByText("Nenhuma avaliação deste tipo de texto.")
    ).toBeInTheDocument();

    await user.click(within(filter).getByRole("radio", { name: "Todos" }));
    expect(
      within(screen.getByRole("list", { name: "Avaliações" })).getAllByRole(
        "listitem"
      )
    ).toHaveLength(2);
  });

  test("selecting a History row reopens its complete Evaluation", async () => {
    const evaluation = {
      ...evaluationFixture({
        band: "Natural",
        evaluatedAt: "2026-09-01T12:00:00.000Z",
        id: "evaluation-to-reopen",
        score: 89,
        summary: "Reopen this Evaluation",
      }),
      originalText: "This writing need correction.",
    };
    const user = userEvent.setup();
    renderHistory([evaluation]);

    await user.click(
      await screen.findByRole("link", { name: /Reopen this Evaluation/u })
    );

    expect(
      await screen.findByRole("heading", { level: 1, name: "Avaliação" })
    ).toBeInTheDocument();
    expect(screen.getByText("Reopen this Evaluation")).toBeInTheDocument();
    expect(
      screen.getByText("This writing need correction.")
    ).toBeInTheDocument();
    // The notebook of a work text shows no corrected version (docs/adr/0060): its Score stands in.
    expect(
      screen.getByText("Nota 89 de 100, faixa Natural")
    ).toBeInTheDocument();
  });

  test("repeated Writing Samples remain distinct newest-first observations", async () => {
    const writingSample = "Check the same writing twice.";
    const evaluationClient = createInMemoryEvaluationClient({
      attempts: [
        createdScenario("First observation"),
        createdScenario("Second observation"),
      ],
    });

    await evaluationClient.evaluateWriting(writingSample, "other");
    await evaluationClient.evaluateWriting(writingSample, "other");

    const router = createAppRouter({
      evaluationClient,
      history: createMemoryHistory({ initialEntries: ["/evaluations"] }),
    });

    render(<RouterProvider router={router} />);

    const history = await screen.findByRole("list", { name: "Avaliações" });
    const recordLinks = within(history).getAllByRole("link");

    expect(
      within(history)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent)
    ).toEqual(["Second observation", "First observation"]);
    expect(recordLinks).toHaveLength(2);
    expect(recordLinks[0]).not.toHaveAttribute(
      "href",
      recordLinks[1]?.getAttribute("href")
    );
  });
});
