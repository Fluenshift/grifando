import type { Evaluation } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";

import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";
import {
  PROGRESS_CLOCK,
  duplicateCategoryEvaluation,
  progressEvaluations,
  withinSevenDaysEvaluation,
  withinThirtyDaysEvaluation,
} from "./-progress.fixtures";

// The first item of a fixture list; the fixtures always hold one.
const firstOf = <Item,>(items: readonly Item[]): Item => {
  const [item] = items;
  if (item === undefined) {
    throw new Error("The fixture list is empty");
  }
  return item;
};

const renderProgress = (
  initialEntry = "/progress",
  seededEvaluations: readonly Evaluation[] = progressEvaluations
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

// The figures in a row, read again after each navigation.
const figures = () => screen.getByRole("region", { name: "Resumo do período" });

const observations = () =>
  within(screen.getByRole("region", { name: "Observações" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

const evidenceHeading = async (name: string) => {
  const evidence = await screen.findByRole("region", { name: "Evidência" });
  await waitFor(() => {
    expect(
      within(evidence).getByRole("heading", { level: 2 })
    ).toHaveTextContent(name);
  });
  return evidence;
};

describe("Progress on one wide sheet (#403)", () => {
  test("speaks Portuguese: the title, the periods, the Text Kind filter and the note on practice", async () => {
    renderProgress();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Progresso" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Só textos de trabalho entram aqui. O treino fica de fora."
      )
    ).toBeInTheDocument();
    expect(screen.getByText(/^Últimos 30 dias · /u)).toHaveTextContent(
      "Últimos 30 dias · 4 de ago. a 3 de set. · Rubrica 1"
    );
    expect(
      within(screen.getByRole("navigation", { name: "Período" }))
        .getAllByRole("link")
        .map((link) => link.textContent)
    ).toStrictEqual(["7 dias", "30 dias", "Tudo"]);
    expect(screen.getByRole("link", { name: "30 dias" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(
      within(screen.getByRole("combobox", { name: "Tipo de texto" }))
        .getAllByRole("option")
        .map((option) => option.textContent)
    ).toStrictEqual(["Todos", "Prompt", "Issue", "Pull request", "Outro"]);
    expect(
      screen.queryByText(/Domínio|Fixação|Mastery|Recall/u)
    ).not.toBeInTheDocument();
  });

  test("puts the figures in a row, the Finding Rate first", async () => {
    renderProgress();
    await screen.findByRole("heading", { level: 1, name: "Progresso" });

    const parts = within(figures())
      .getAllByRole("region")
      .map((group) => group.getAttribute("aria-label"));
    expect(parts).toStrictEqual([
      "Taxa de erros",
      "Avaliações",
      "Palavras em inglês",
      "Nota média",
    ]);
    expect(
      within(figures()).getByRole("region", { name: "Taxa de erros" })
    ).toHaveTextContent(
      "1,5 erros por 100 palavras em inglês" +
        "Medida principal · 3 erros em 200 palavras"
    );
    expect(figures()).toHaveTextContent("2 avaliações");
    expect(figures()).toHaveTextContent("200 palavras em inglês");
    expect(figures()).toHaveTextContent("80 nota média · Claro");
    expect(figures()).toHaveTextContent("Secundária");
  });

  test("each period holds exactly its Evaluations", async () => {
    const user = userEvent.setup();
    renderProgress();
    await screen.findByRole("heading", { level: 1, name: "Progresso" });

    expect(figures()).toHaveTextContent("2 avaliações");
    expect(figures()).toHaveTextContent("3 erros em 200 palavras");

    await user.click(screen.getByRole("link", { name: "7 dias" }));
    await waitFor(() => {
      expect(figures()).toHaveTextContent("1 avaliação");
    });
    expect(figures()).toHaveTextContent("1 erro em 100 palavras");
    expect(screen.getByRole("link", { name: "7 dias" })).toHaveAttribute(
      "aria-current",
      "page"
    );

    await user.click(screen.getByRole("link", { name: "Tudo" }));
    await waitFor(() => {
      expect(figures()).toHaveTextContent("3 avaliações");
    });
    expect(figures()).toHaveTextContent("4 erros em 400 palavras");
    expect(screen.getByText(/^Todo o histórico · /u)).toHaveTextContent(
      "Todo o histórico · desde 27 de abr. · Rubrica 1"
    );
  });

  test("filters Progress and its evidence by Text Kind, and keeps the filter across periods", async () => {
    const user = userEvent.setup();
    const router = renderProgress("/progress", [
      { ...withinSevenDaysEvaluation, textKind: "pull-request" },
      withinThirtyDaysEvaluation,
    ]);
    const filter = await screen.findByRole("combobox", {
      name: "Tipo de texto",
    });

    expect(filter).toHaveValue("");
    expect(figures()).toHaveTextContent("2 avaliações");

    await user.selectOptions(filter, "Pull request");
    await waitFor(() => {
      expect(figures()).toHaveTextContent("1 avaliação");
    });
    expect(router.state.location.search).toMatchObject({
      textKind: "pull-request",
    });
    expect(screen.getByRole("combobox", { name: "Tipo de texto" })).toHaveValue(
      "pull-request"
    );

    await user.click(
      within(figures()).getByRole("link", { name: "Ver os erros" })
    );
    const evidence = await evidenceHeading("Taxa de erros");
    const findings = within(
      within(evidence).getByRole("list", { name: "Erros" })
    ).getAllByRole("listitem");
    expect(findings).toHaveLength(1);
    expect(findings[0]).toHaveTextContent("One spelling correction");
    expect(router.state.location.search).toMatchObject({
      insight: "finding-rate",
      textKind: "pull-request",
    });

    await user.click(screen.getByRole("link", { name: "7 dias" }));
    await waitFor(() => {
      expect(router.state.location.search).toMatchObject({
        period: "7-days",
        textKind: "pull-request",
      });
    });

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Tipo de texto" }),
      "Todos"
    );
    await waitFor(() => {
      expect(router.state.location.search).not.toHaveProperty("textKind");
    });
  });

  test("ignores a Text Kind in the address that is not one", async () => {
    renderProgress("/progress?textKind=tweet", [
      { ...withinSevenDaysEvaluation, textKind: "pull-request" },
      withinThirtyDaysEvaluation,
    ]);

    expect(
      await screen.findByRole("combobox", { name: "Tipo de texto" })
    ).toHaveValue("");
    expect(figures()).toHaveTextContent("2 avaliações");
  });

  test("lists the Progress Insights, each opening its evidence", async () => {
    renderProgress();
    await screen.findByRole("heading", { level: 1, name: "Progresso" });

    expect(observations()).toStrictEqual([
      "Ortografia: 2 erros, em 2 de 2 avaliações (100%). Ver os erros",
      "Artigo: 1 erro, em 1 de 2 avaliações (50%). Ver os erros",
      "Correção recorrente: tset virou test 2 vezes. Ver os erros",
    ]);
    const region = screen.getByRole("region", { name: "Observações" });
    expect(within(region).getByText("tset")).toHaveAttribute("lang", "en");
    expect(within(region).getByText("test")).toHaveAttribute("lang", "en");
    expect(screen.queryByText(/could|might/u)).not.toBeInTheDocument();
  });

  test("a category's Progress Insight reveals its exact source Findings", async () => {
    const user = userEvent.setup();
    renderProgress();

    await user.click(
      await screen.findByRole("link", { name: "Ver os erros: Ortografia" })
    );

    const evidence = await evidenceHeading("Ortografia");
    const items = within(
      within(evidence).getByRole("list", { name: "Erros" })
    ).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Ortografia · Leve");
    expect(items[0]).toHaveTextContent("tset → test");
    expect(items[0]).toHaveTextContent("One spelling correction");
    expect(items[1]).toHaveTextContent("Spelling and article corrections");
    expect(within(items[0] as HTMLElement).getByText("tset")).toHaveAttribute(
      "lang",
      "en"
    );
    for (const explanation of within(evidence).getAllByText(
      "The letters were reversed."
    )) {
      expect(explanation).toHaveClass("wrap-anywhere");
    }
    expect(evidence).not.toHaveTextContent("documentation");

    await user.click(
      within(items[0] as HTMLElement).getByRole("link", {
        name: "Abrir avaliação",
      })
    );
    expect(
      await screen.findByRole("heading", { level: 1, name: "Avaliação" })
    ).toBeInTheDocument();
    expect(screen.getByText("One spelling correction")).toBeInTheDocument();
  });

  test("one Evaluation counts once per category but reveals every Finding", async () => {
    const user = userEvent.setup();
    const router = renderProgress("/progress", [
      duplicateCategoryEvaluation,
      withinSevenDaysEvaluation,
    ]);
    await screen.findByRole("heading", { level: 1, name: "Progresso" });

    expect(observations()[0]).toBe(
      "Ortografia: 3 erros, em 2 de 2 avaliações (100%). Ver os erros"
    );

    await user.click(
      screen.getByRole("link", { name: "Ver os erros: Ortografia" })
    );
    const evidence = await evidenceHeading("Ortografia");
    expect(
      within(
        within(evidence).getByRole("list", { name: "Erros" })
      ).getAllByRole("listitem")
    ).toHaveLength(3);
    expect(router.state.location.search).toMatchObject({
      category: "Spelling",
      insight: "category",
      period: "30-days",
    });
  });

  test("a recurring Correction and the figures reveal their evidence, and the evidence closes", async () => {
    const user = userEvent.setup();
    const router = renderProgress();

    await user.click(
      await screen.findByRole("link", {
        name: "Ver os erros: tset virou test",
      })
    );
    let evidence = await evidenceHeading("tset → test");
    expect(
      within(
        within(evidence).getByRole("list", { name: "Erros" })
      ).getAllByRole("listitem")
    ).toHaveLength(2);
    // The Correction travels in the history state, never in the address (ADR 0008).
    expect(router.state.location.href).not.toContain("tset");

    await user.click(
      within(figures()).getByRole("link", { name: "Ver os erros" })
    );
    evidence = await evidenceHeading("Taxa de erros");
    expect(
      within(
        within(evidence).getByRole("list", { name: "Erros" })
      ).getAllByRole("listitem")
    ).toHaveLength(3);
    expect(
      within(
        within(evidence).getByRole("list", { name: "Avaliações" })
      ).getAllByRole("listitem")
    ).toHaveLength(2);

    await user.click(
      within(figures()).getByRole("link", { name: "Ver as avaliações" })
    );
    evidence = await evidenceHeading("Nota média");
    expect(
      within(evidence).queryByRole("list", { name: "Erros" })
    ).not.toBeInTheDocument();
    const contributing = within(evidence).getByRole("list", {
      name: "Avaliações",
    });
    expect(within(contributing).getAllByRole("listitem")).toHaveLength(2);
    expect(contributing).toHaveTextContent("90 · Natural");
    expect(contributing).toHaveTextContent("70 · Claro");
    expect(contributing).toHaveTextContent("100 palavras em inglês · 1 erro");

    await user.click(
      within(evidence).getByRole("link", { name: "Fechar a evidência" })
    );
    await waitFor(() => {
      expect(
        screen.queryByRole("region", { name: "Evidência" })
      ).not.toBeInTheDocument();
    });
  });

  test("incompatible Rubric Versions stay separate and labeled", async () => {
    renderProgress();
    await screen.findByRole("heading", { level: 1, name: "Progresso" });

    expect(figures()).toHaveTextContent("2 avaliações");
    const other = screen.getByRole("region", { name: "Outras rubricas" });
    expect(other).toHaveTextContent("Rubrica 2");
    expect(other).toHaveTextContent("1 avaliação");
    expect(other).toHaveTextContent("50 palavras em inglês");
    expect(other).toHaveTextContent("1 erro");
    expect(other).toHaveTextContent(
      "Estas avaliações usam outra rubrica, por isso ficam à parte."
    );
    expect(
      screen.getByRole("region", { name: "Observações" })
    ).not.toHaveTextContent("Clareza");
  });

  test("sparse evidence stays descriptive", async () => {
    renderProgress("/progress?period=7-days");
    await screen.findByRole("heading", { level: 1, name: "Progresso" });

    expect(
      within(figures()).getByRole("region", { name: "Taxa de erros" })
    ).toHaveTextContent("1 erros por 100 palavras em inglês");
    expect(figures()).toHaveTextContent("90 nota média · Natural");
    expect(observations()).toStrictEqual([
      "Ortografia: 1 erro, em 1 de 1 avaliação (100%). Ver os erros",
    ]);
    expect(screen.queryByText(/melhorou|piorou/iu)).not.toBeInTheDocument();
  });

  test("deletion recomputes Progress even after an intent preload", async () => {
    const user = userEvent.setup();
    renderProgress();
    await screen.findByRole("heading", { level: 1, name: "Progresso" });
    expect(figures()).toHaveTextContent("2 avaliações");

    await user.click(screen.getByRole("link", { name: "Histórico" }));
    await user.click(
      await screen.findByRole("link", { name: /One spelling correction/u })
    );
    await user.click(
      await screen.findByRole("button", { name: "Apagar avaliação" })
    );
    await user.click(
      await screen.findByRole("button", { name: "Apagar para sempre" })
    );
    await screen.findByRole("heading", { level: 1, name: "Histórico" });

    await user.click(screen.getByRole("link", { name: "Progresso" }));

    await waitFor(() => {
      expect(figures()).toHaveTextContent("1 avaliação");
    });
    expect(figures()).toHaveTextContent("2 erros por 100 palavras em inglês");
    expect(figures()).toHaveTextContent("2 erros em 100 palavras");
    expect(observations()).not.toContain(
      "Correção recorrente: tset virou test 2 vezes. Ver os erros"
    );
  });

  test("repeated Writing Samples remain separate observations", async () => {
    const user = userEvent.setup();
    const router = createAppRouter({
      evaluationClient: createInMemoryEvaluationClient({
        now: () => new Date(PROGRESS_CLOCK),
      }),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });

    render(<RouterProvider router={router} />);

    await screen.findByRole("heading", { level: 1, name: "Novo texto" });
    await router.preloadRoute({ to: "/progress" });

    const input = screen.getByRole("textbox", { name: "Texto em inglês" });
    await user.type(input, "This writing needs no correction.");
    await user.click(screen.getByRole("button", { name: "Avaliar" }));
    await screen.findByText("Nenhum erro neste texto.");
    // The strip empties after each Evaluation; the same text goes in again.
    await user.type(input, "This writing needs no correction.");
    await user.click(screen.getByRole("button", { name: "Avaliar" }));
    await waitFor(() => {
      expect(input).toHaveValue("");
    });

    await user.click(screen.getByRole("link", { name: "Progresso" }));

    await screen.findByRole("heading", { level: 1, name: "Progresso" });
    await waitFor(() => {
      expect(figures()).toHaveTextContent("2 avaliações");
    });
    expect(figures()).toHaveTextContent("18 palavras em inglês");
  });

  test("no compatible evidence shows an honest empty state", async () => {
    const user = userEvent.setup();
    const router = createAppRouter({
      evaluationClient: createInMemoryEvaluationClient(),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });

    render(<RouterProvider router={router} />);

    await user.click(await screen.findByRole("link", { name: "Progresso" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Progresso" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Nenhuma avaliação neste período.")
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Resumo do período" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Observações" })
    ).not.toBeInTheDocument();

    const write = screen.getByRole("link", { name: "Escrever um texto" });
    expect(write).toHaveAttribute("href", "/");
    await user.click(write);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Novo texto" })
    ).toBeInTheDocument();
  });

  test("keeps long unbroken source explanations reachable", async () => {
    const longExplanation = "evidence".repeat(100);
    renderProgress(
      "/progress?period=30-days&insight=category&category=Spelling",
      [
        {
          ...withinSevenDaysEvaluation,
          findings: [
            {
              ...firstOf(withinSevenDaysEvaluation.findings),
              explanation: longExplanation,
            },
          ],
          id: "long-source-evidence",
        },
      ]
    );

    expect(await screen.findByText(longExplanation)).toHaveClass(
      "wrap-anywhere"
    );
  });
});
