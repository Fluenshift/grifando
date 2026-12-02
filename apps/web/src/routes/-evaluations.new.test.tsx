import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";

describe("New Evaluation compatibility route", () => {
  test("redirects old creation links to the Writing Desk", async () => {
    const router = createAppRouter({
      evaluationClient: createInMemoryEvaluationClient(),
      history: createMemoryHistory({ initialEntries: ["/evaluations/new"] }),
    });

    render(<RouterProvider router={router} />);

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/");
    });
    expect(
      await screen.findByRole("link", { name: "Escrever" })
    ).toHaveAttribute("href", "/");
  });

  test("primary navigation exposes permanent product surfaces only", async () => {
    const router = createAppRouter({
      evaluationClient: createInMemoryEvaluationClient(),
      history: createMemoryHistory({ initialEntries: ["/evaluations/new"] }),
    });

    render(<RouterProvider router={router} />);

    const navigation = await screen.findByRole("navigation", {
      name: "Navegação principal",
    });

    expect(navigation).toHaveTextContent("Escrever");
    expect(navigation).toHaveTextContent("Histórico");
    expect(navigation).toHaveTextContent("Progresso");
    expect(navigation).toHaveTextContent("Configurações");
    expect(
      screen.queryByRole("link", { name: "New Evaluation" })
    ).not.toBeInTheDocument();
  });
});
