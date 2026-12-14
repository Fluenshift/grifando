import type { Evaluation } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";

import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";

const evaluation = {
  band: "Natural",
  correctedText: "Review why the test fails.",
  evaluatedAt: "2026-09-01T12:00:00.000Z",
  evaluatedEnglishWordCount: 5,
  findings: [
    {
      category: "Spelling",
      correction: "test",
      explanation: "The letters were reversed.",
      originalText: "tset",
      severity: "Minor",
    },
  ],
  id: "evaluation-to-delete",
  model: "fixture-model",
  originalText: "Review why the tset fails.",
  provider: "Fixture provider",
  rubricVersion: "1",
  score: 85,
  suggestions: [
    {
      alternative: "Explain why the test fails.",
      explanation: "The preferred verb depends on the intended request.",
      originalText: "Review why the test fails.",
    },
  ],
  summary: "Evaluation retained after cancel",
  textKind: "other",
} satisfies Evaluation;

describe("Evaluation deletion", () => {
  test("the safe cancel path explains deletion and keeps the Evaluation", async () => {
    const user = userEvent.setup();
    const router = createAppRouter({
      evaluationClient: createInMemoryEvaluationClient({
        seededEvaluations: [evaluation],
      }),
      history: createMemoryHistory({
        initialEntries: [`/evaluations/${evaluation.id}`],
      }),
    });

    render(<RouterProvider router={router} />);

    const deleteTrigger = await screen.findByRole(
      "button",
      { name: "Apagar avaliação" },
      { timeout: 3000 }
    );
    await user.click(deleteTrigger);

    const confirmation = await screen.findByRole("dialog", {
      name: "Apagar esta avaliação?",
    });
    expect(confirmation).toHaveTextContent("Avaliação de 1 de set. de 2026.");
    expect(confirmation).toHaveTextContent(
      "Apaga o texto e as correções dele, para sempre."
    );
    expect(confirmation).toHaveTextContent("O Progresso se atualiza.");

    const cancel = within(confirmation).getByRole("button", {
      name: "Cancelar",
    });
    expect(cancel).toHaveFocus();
    await user.click(cancel);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(deleteTrigger).toHaveFocus();

    await user.click(screen.getByRole("link", { name: "Histórico" }));
    expect(
      await screen.findByRole("heading", {
        level: 3,
        name: "Evaluation retained after cancel",
      })
    ).toBeInTheDocument();
  });

  test("confirmation removes only that complete record and returns to History", async () => {
    const retainedEvaluation = {
      ...evaluation,
      evaluatedAt: "2026-08-31T12:00:00.000Z",
      id: "evaluation-to-retain",
      summary: "Evaluation that remains",
    };
    const user = userEvent.setup();
    const router = createAppRouter({
      evaluationClient: createInMemoryEvaluationClient({
        seededEvaluations: [retainedEvaluation, evaluation],
      }),
      history: createMemoryHistory({
        initialEntries: ["/evaluations"],
      }),
    });

    render(<RouterProvider router={router} />);

    await user.click(
      await screen.findByRole("link", {
        name: /Evaluation retained after cancel/u,
      })
    );
    await user.click(
      await screen.findByRole("button", { name: "Apagar avaliação" })
    );
    await user.click(
      await screen.findByRole("button", { name: "Apagar para sempre" })
    );

    expect(
      await screen.findByRole("heading", { level: 1, name: "Histórico" })
    ).toBeInTheDocument();
    expect(await screen.findByText("Avaliação apagada.")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        level: 3,
        name: "Evaluation retained after cancel",
      })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 3,
        name: "Evaluation that remains",
      })
    ).toBeInTheDocument();

    await router.navigate({
      params: { evaluationId: evaluation.id },
      to: "/evaluations/$evaluationId",
    });
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Avaliação não encontrada",
      })
    ).toBeInTheDocument();
  });

  test("a failed deletion keeps the record and offers a safe retry", async () => {
    const user = userEvent.setup();
    const router = createAppRouter({
      evaluationClient: createInMemoryEvaluationClient({
        deletionAttempts: [
          { error: new Error("Storage unavailable"), kind: "failure" },
          { kind: "deleted" },
        ],
        seededEvaluations: [evaluation],
      }),
      history: createMemoryHistory({
        initialEntries: [`/evaluations/${evaluation.id}`],
      }),
    });

    render(<RouterProvider router={router} />);

    await user.click(
      await screen.findByRole("button", { name: "Apagar avaliação" })
    );
    await user.click(
      await screen.findByRole("button", { name: "Apagar para sempre" })
    );

    const confirmation = await screen.findByRole("dialog", {
      name: "Apagar esta avaliação?",
    });
    expect(await within(confirmation).findByRole("alert")).toHaveTextContent(
      "Não foi possível apagar a avaliação. Ela continua guardada."
    );
    expect(
      within(confirmation).getByRole("button", { name: "Tentar de novo" })
    ).toBeEnabled();
    expect(
      within(confirmation).getByRole("button", { name: "Cancelar" })
    ).toBeEnabled();

    await user.click(
      within(confirmation).getByRole("button", { name: "Tentar de novo" })
    );
    expect(
      await screen.findByRole("heading", { level: 1, name: "Histórico" })
    ).toBeInTheDocument();
    expect(screen.getByText("Nenhuma avaliação ainda.")).toBeInTheDocument();
  });
});
