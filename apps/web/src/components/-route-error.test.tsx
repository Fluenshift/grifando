// A screen whose loader failed stays inside the shell, in Portuguese (#435): the header stays, the
// page says it did not open, and Tentar de novo loads it again. No raw error reaches the screen.
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { AcademyRequestError } from "../features/academy/academy-client";
import type { AcademyClient } from "../features/academy/academy-client";
import { createInMemoryAcademyClient } from "../features/academy/in-memory-academy-client";
import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";

const FAILED = "Não foi possível abrir esta página";

// An Academy client whose Mistake Notebook fails with each error in turn, then answers.
const failingNotebook = (...errors: readonly Error[]): AcademyClient => {
  const remaining = [...errors];
  const client = createInMemoryAcademyClient({
    mistakeNotebook: {
      breakdown: { allTime: [], last30Days: [] },
      patterns: [],
    },
  });
  return {
    ...client,
    getMistakeNotebook: () => {
      const error = remaining.shift();
      return error === undefined
        ? client.getMistakeNotebook()
        : Promise.reject(error);
    },
  };
};

// Opens the Mistake Notebook once its loader has run.
const renderMistakes = async (academyClient: AcademyClient) => {
  const router = createAppRouter({
    academyClient,
    evaluationClient: createInMemoryEvaluationClient(),
    history: createMemoryHistory({ initialEntries: ["/mistakes"] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
};

describe("A screen whose loader failed", () => {
  it("keeps the header and says in Portuguese that the page did not open", async () => {
    await renderMistakes(failingNotebook(new Error("private cause")));

    expect(
      screen.getByRole("navigation", { name: "Navegação principal" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: FAILED })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Algo deu errado ao carregar a página. Tente de novo em um instante."
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(/private cause/u)).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir para Escrever" })
    ).toHaveAttribute("href", "/");
  });

  it("says what a known Academy failure asks of the Learner", async () => {
    await renderMistakes(
      failingNotebook(
        new AcademyRequestError(401, {
          code: "SESSION_REQUIRED",
          error: "Session required",
        })
      )
    );

    expect(
      screen.getByText("Sua sessão expirou. Recarregue a página.")
    ).toBeInTheDocument();
  });

  it("loads the page again on Tentar de novo", async () => {
    await renderMistakes(failingNotebook(new Error("busy")));

    await userEvent.click(
      screen.getByRole("button", { name: "Tentar de novo" })
    );

    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { level: 1, name: FAILED })
      ).not.toBeInTheDocument();
    });
    expect(
      screen.getByRole("navigation", { name: "Navegação principal" })
    ).toBeInTheDocument();
  });
});
