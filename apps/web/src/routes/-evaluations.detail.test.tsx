// The Evaluation page in Caderno grifado (docs/adr/0054, #414): the Writing Desk's notebook without
// its strip, with the way back to History and Apagar above it and the nearby Evaluations under it.
// The notebook's marks, notes and counts are the Writing Desk's, covered in
// -writing-desk.test.tsx; these screen tests assert what this page shows and its Portuguese copy
// (docs/adr/0049).
import type { Evaluation } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";

import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";

const evaluation = {
  band: "Natural",
  correctedText: "I sent the report.",
  evaluatedAt: "2026-09-01T12:00:00.000Z",
  evaluatedEnglishWordCount: 4,
  findings: [
    {
      category: "Spelling",
      correction: "the",
      explanation: "As letras estão trocadas.",
      originalText: "teh",
      severity: "Minor",
    },
  ],
  id: "evaluation-with-finding",
  model: "openai/gpt-5.6-terra",
  originalText: "I sent teh report.",
  provider: "OpenRouter",
  rubricVersion: "1",
  score: 85,
  suggestions: [
    {
      alternative: "I sent over the report.",
      explanation: "Over marca a entrega.",
      originalText: "I sent",
    },
  ],
  summary: "Um erro de ortografia.",
  textKind: "other",
} satisfies Evaluation;

// Opens the Evaluation page at the URL once its route has loaded, so a missing part fails at once.
const renderAt = async (url: string, evaluations: readonly Evaluation[]) => {
  const router = createAppRouter({
    evaluationClient: createInMemoryEvaluationClient({
      seededEvaluations: evaluations,
    }),
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
};

const renderEvaluationPage = (detail: Evaluation) =>
  renderAt(`/evaluations/${detail.id}`, [detail]);

test("lays the Evaluation on the notebook: the text on the left page, the corrections on the right", async () => {
  await renderEvaluationPage(evaluation);

  expect(
    screen.getByRole("heading", { level: 1, name: "Avaliação" })
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Histórico" })).toHaveAttribute(
    "aria-current",
    "page"
  );
  const left = screen.getByRole("region", { name: "Seu texto" });
  const right = screen.getByRole("region", { name: "Correções" });
  expect(left.compareDocumentPosition(right)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING
  );
  // The marks add each Correction and each note's number to the text.
  expect(within(left).getByTestId("marked-text")).toHaveTextContent(
    /^I sent.*teh.*report\.$/u
  );
  expect(within(right).getByText("1 erro · 1 sugestão")).toBeInTheDocument();
  expect(
    within(right).getByText("Nota 85 de 100, faixa Natural")
  ).toBeInTheDocument();
  expect(within(right).getByText("Um erro de ortografia.")).toBeInTheDocument();
  expect(
    within(right).queryByRole("link", { name: "Abrir avaliação" })
  ).not.toBeInTheDocument();
});

// The Evaluation keeps the Judge's corrected version; the notebook leaves it out (#486).
test("shows no corrected version and nothing to copy", async () => {
  await renderEvaluationPage(evaluation);

  const right = screen.getByRole("region", { name: "Correções" });
  expect(
    within(right).queryByRole("heading", { name: "Versão corrigida" })
  ).not.toBeInTheDocument();
  expect(
    within(right).queryByText("I sent the report.")
  ).not.toBeInTheDocument();
  expect(
    within(right).queryByRole("button", { name: "Copiar" })
  ).not.toBeInTheDocument();
});

test("writes one note per Error and per Suggestion", async () => {
  await renderEvaluationPage(evaluation);

  const [finding, suggestion] = within(
    screen.getByRole("list", { name: "Erros e sugestões" })
  ).getAllByRole("listitem");
  expect(finding).toHaveTextContent("Erro 1");
  expect(finding).toHaveTextContent("As letras estão trocadas.");
  expect(suggestion).toHaveTextContent("Over marca a entrega.");
  expect(suggestion).toHaveTextContent("Sugestão, não é erro");
});

test.each([
  { kind: "pull-request" as const, word: "Pull request" },
  // The server reads an Evaluation stored before Text Kinds as other (TK-04).
  { kind: "other" as const, word: "Outro" },
])(
  "names the Text Kind $kind as $word on the left page (TK-06)",
  async ({ kind, word }) => {
    await renderEvaluationPage({ ...evaluation, textKind: kind });

    expect(
      within(screen.getByRole("region", { name: "Seu texto" })).getByText(word)
    ).toBeInTheDocument();
  }
);

test("leads back to History", async () => {
  await renderEvaluationPage(evaluation);

  expect(
    screen.getByRole("link", { name: "Voltar ao histórico" })
  ).toHaveAttribute("href", "/evaluations");
});

test("says so when the Evaluation does not exist", async () => {
  await renderAt("/evaluations/missing", [evaluation]);

  expect(
    screen.getByRole("heading", {
      level: 1,
      name: "Avaliação não encontrada",
    })
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Voltar ao histórico" })
  ).toHaveAttribute("href", "/evaluations");
});
