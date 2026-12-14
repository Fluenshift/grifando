// The application shell's header (#417): Treino is the current page on every screen of the
// Treino, the Treino home and each screen it opens, and only there.
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";
import { treinoAcademyClient } from "../routes/-treino.fixtures";

// The labels of the primary navigation's links marked as the current page, once the screen at
// the URL has loaded.
const currentPagesAt = async (url: string) => {
  const router = createAppRouter({
    academyClient: treinoAcademyClient(),
    deployProfile: "local",
    evaluationClient: createInMemoryEvaluationClient(),
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);

  return within(
    await screen.findByRole("navigation", { name: "Navegação principal" })
  )
    .getAllByRole("link")
    .filter((link) => link.getAttribute("aria-current") === "page")
    .map((link) => link.textContent);
};

describe("Header", () => {
  test.each([
    "/academy",
    "/today",
    "/exercises",
    "/write?mode=daily",
    "/mistakes",
    "/explain-code",
    "/technical",
    "/interview",
  ])("marks Treino as the current page at %s", async (url) => {
    expect(await currentPagesAt(url)).toStrictEqual(["Treino"]);
  });

  test.each([
    ["/", "Escrever"],
    ["/captured", "Coletados"],
    ["/evaluations", "Histórico"],
    ["/progress", "Progresso"],
    ["/settings", "Configurações"],
  ])("marks only its own link at %s", async (url, label) => {
    expect(await currentPagesAt(url)).toStrictEqual([label]);
  });
});
