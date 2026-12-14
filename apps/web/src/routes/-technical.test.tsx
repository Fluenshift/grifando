// The Temas técnicos page (`/technical`) in Caderno grifado (docs/adr/0054, #406): the technical
// Practice Prompts by Technical Category on the notebook's two pages, each opening /write with its
// prompt. Grifando's /technical page (74dbb9f) reads no repository, so it ports from source under
// docs/adr/0025, decision 5; the bank is packages/core's. The screen test asserts roles, labels
// and the Portuguese copy (docs/adr/0049).
import { TECHNICAL_CATEGORIES } from "@grifando/contract";
import { TECHNICAL_PROMPTS } from "@grifando/core/technical-prompts";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";

const renderTechnical = async () => {
  const router = createAppRouter({
    evaluationClient: createInMemoryEvaluationClient(),
    history: createMemoryHistory({ initialEntries: ["/technical"] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
};

describe("/technical", () => {
  it("lists every technical prompt under its category, across the notebook's two pages", async () => {
    await renderTechnical();

    const left = screen.getByRole("region", { name: "Temas técnicos" });
    expect(left).toHaveTextContent(
      "Escreva sobre os assuntos que desenvolvedores explicam no dia a dia. Escolha uma proposta para começar."
    );
    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent)
    ).toEqual([
      "Backend",
      "Frontend",
      "DevOps",
      "Bancos de dados",
      "Cloud",
      "Arquitetura",
      "Algoritmos",
      "Testes",
      "Git",
      "GitHub",
      "Code Review",
      "Segurança",
      "IA",
      "System Design",
    ]);
    // The names a developer says in English are marked so (docs/adr/0054).
    expect(
      screen.getByRole("heading", { level: 2, name: "Backend" })
    ).toHaveAttribute("lang", "en");
    expect(
      screen.getByRole("heading", { level: 2, name: "Segurança" })
    ).not.toHaveAttribute("lang");
    expect(TECHNICAL_CATEGORIES).toHaveLength(14);
    expect(
      within(left).getByRole("heading", { level: 2, name: "Backend" })
    ).toBeInTheDocument();
    expect(
      within(left).queryByRole("heading", { level: 2, name: "System Design" })
    ).not.toBeInTheDocument();
  });

  it("opens /write with each prompt, written in English", async () => {
    await renderTechnical();

    const prompts = within(screen.getByRole("main")).getAllByRole("link");
    expect(prompts).toHaveLength(TECHNICAL_PROMPTS.length);
    const backend = screen.getByRole("link", {
      name: "Explain the difference between synchronous and asynchronous request handling.",
    });
    expect(backend).toHaveAttribute("href", "/write?promptId=backend-1");
    expect(
      within(backend).getByText(
        "Explain the difference between synchronous and asynchronous request handling."
      )
    ).toHaveAttribute("lang", "en");
  });
});
