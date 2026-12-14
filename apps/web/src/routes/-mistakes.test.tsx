// The Caderno de erros (`/mistakes`) in Caderno grifado (docs/adr/0054, #406): the patterns on the
// left page, each its example corrected in pen and how often it came back, and the most common
// Mistake Categories on the right page. No Mastery Level and no Recall on screen (ADR 0054,
// decision 6). Ported from Grifando's characterization of its /mistakes page, the Mistake Notebook
// (74dbb9f, migration/characterization/grifando/files/src/app/pages.characterization.test.ts),
// under docs/adr/0005 and docs/adr/0025. The route test of apps/server checks the patterns, their
// derived state and the breakdowns; this screen test checks what the page renders from them, the
// time range and origin filters it applies from its own URL, and its Portuguese copy
// (docs/adr/0049).
import type { MistakeNotebook, NotebookPattern } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { createInMemoryAcademyClient } from "../features/academy/in-memory-academy-client";
import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";

// Opens the URL with the notebook once its loader has run, and answers its history.
const renderAt = async (url: string, mistakeNotebook: MistakeNotebook) => {
  const history = createMemoryHistory({ initialEntries: [url] });
  const router = createAppRouter({
    academyClient: createInMemoryAcademyClient({ mistakeNotebook }),
    evaluationClient: createInMemoryEvaluationClient(),
    history,
  });
  await router.load();
  const view = render(<RouterProvider router={router} />);
  return { history, view };
};

const pattern = (
  overrides: Partial<NotebookPattern> & Pick<NotebookPattern, "category" | "id">
): NotebookPattern => ({
  due: false,
  exampleCorrection: `${overrides.id} correction`,
  exampleOriginal: `${overrides.id} original`,
  fading: false,
  l1Transfer: false,
  lastSeenAt: new Date().toISOString(),
  masteryLevel: "ACTIVE",
  occurrenceCount: 1,
  ...overrides,
});

const NOTEBOOK: MistakeNotebook = {
  breakdown: {
    allTime: [
      { category: "PREPOSITIONS", count: 2, percentage: 66.7 },
      { category: "ARTICLES", count: 1, percentage: 33.3 },
    ],
    last30Days: [{ category: "PREPOSITIONS", count: 2, percentage: 100 }],
  },
  patterns: [
    pattern({
      category: "PREPOSITIONS",
      due: true,
      id: "depend-on",
      l1Transfer: true,
      occurrenceCount: 2,
    }),
    pattern({
      category: "ARTICLES",
      due: true,
      fading: true,
      id: "a-an",
      masteryLevel: "MASTERED",
    }),
  ],
};

const EMPTY: MistakeNotebook = {
  breakdown: { allTime: [], last30Days: [] },
  patterns: [],
};

const leftPage = () => screen.getByRole("region", { name: "Caderno de erros" });

const rightPage = () => screen.getByRole("region", { name: "Mais comuns" });

// What each item of a list says.
const itemsOf = (list: HTMLElement) =>
  within(list)
    .getAllByRole("listitem")
    .map((item) => item.textContent ?? "");

const patternList = () =>
  within(leftPage()).getByRole("list", { name: "Padrões" });

describe("/mistakes", () => {
  it("lays the patterns on the left page and the most common categories on the right", async () => {
    await renderAt("/mistakes", NOTEBOOK);

    expect(leftPage().compareDocumentPosition(rightPage())).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    expect(
      within(leftPage()).getByText("2 padrões para revisar hoje.")
    ).toBeInTheDocument();
    expect(
      within(leftPage()).getByRole("link", { name: "Treinar agora" })
    ).toHaveAttribute("href", "/exercises");
    expect(within(leftPage()).getByText("2 padrões")).toBeInTheDocument();
    const [dependOn] = within(patternList()).getAllByRole("listitem");
    expect(
      within(dependOn as HTMLElement).getByText("depend-on original")
    ).toHaveProperty("tagName", "S");
    expect(dependOn).toHaveTextContent("depend-on correction");
    expect(dependOn).toHaveTextContent(
      "Preposições · vem do português · última vez hoje"
    );
    // The count reads "2×", and "2 vezes nos seus textos" to a screen reader.
    expect(dependOn).toHaveTextContent(/2×\s*vezes nos seus textos/u);
    expect(itemsOf(within(rightPage()).getByRole("list"))).toStrictEqual([
      "Preposições66,7%",
      "Artigos33,3%",
    ]);
    // "Categoria de erro" is the Error Category's word, not the Mistake Category's (CONTEXT.md).
    expect(rightPage()).not.toHaveTextContent("Categorias de erro");
  });

  // ADR 0054, decision 6: the redesign hides the Mastery Level and Recall for now.
  it("shows no Mastery Level and no Recall", async () => {
    await renderAt("/mistakes", NOTEBOOK);

    expect(screen.getByRole("main")).not.toHaveTextContent(
      /Active|Improving|Mastered|Fading|domina|esquec|recall/iu
    );
  });

  it("says what to do while the notebook is empty", async () => {
    await renderAt("/mistakes", EMPTY);

    expect(within(leftPage()).getByText("0 padrões")).toBeInTheDocument();
    expect(
      within(leftPage()).getByText(
        "Nenhum erro anotado ainda. Avalie um texto para começar o caderno."
      )
    ).toBeInTheDocument();
    expect(
      within(leftPage()).getByRole("link", { name: "Escrever um texto" })
    ).toHaveAttribute("href", "/");
    expect(
      within(rightPage()).getByText("Nenhum erro anotado ainda.")
    ).toBeInTheDocument();
  });

  it("narrows the breakdown to 30 days", async () => {
    await renderAt("/mistakes?window=30d", NOTEBOOK);

    expect(itemsOf(within(rightPage()).getByRole("list"))).toStrictEqual([
      "Preposições100%",
    ]);
    expect(
      within(
        within(rightPage()).getByRole("navigation", { name: "Período" })
      ).getByRole("link", { name: "Últimos 30 dias" })
    ).toHaveAttribute("aria-current", "page");
  });

  it("narrows the patterns to those that come from Portuguese", async () => {
    await renderAt("/mistakes?origin=pt", NOTEBOOK);

    expect(within(leftPage()).getByText("1 padrão")).toBeInTheDocument();
    expect(itemsOf(patternList())).toHaveLength(1);
    expect(patternList()).toHaveTextContent("depend-on original");
    expect(
      within(
        within(leftPage()).getByRole("navigation", { name: "Origem" })
      ).getByRole("link", { name: "Vem do português" })
    ).toHaveAttribute("aria-current", "page");
  });

  it("says so when no pattern comes from Portuguese", async () => {
    await renderAt("/mistakes?origin=pt", {
      ...NOTEBOOK,
      patterns: NOTEBOOK.patterns.map((entry) => ({
        ...entry,
        l1Transfer: false,
      })),
    });

    expect(
      within(leftPage()).getByText("Nenhum padrão vem do português ainda.")
    ).toBeInTheDocument();
  });
});

// ADR 0020 keeps Grifando's searchable Mistake Notebook (SPEC §5.2), which Grifando's code never
// built (#276). The query narrows the patterns the page shows and never enters its URL (ADR 0008).
describe("Caderno de erros search", () => {
  it("narrows the patterns to those whose example or category matches, without touching the URL", async () => {
    const { history } = await renderAt("/mistakes", {
      breakdown: { allTime: [], last30Days: [] },
      patterns: [
        pattern({
          category: "PREPOSITIONS",
          exampleOriginal: "It depends of the release.",
          id: "depend-on",
        }),
        pattern({
          category: "VERB_TENSE",
          exampleOriginal: "Yesterday I goed home.",
          id: "past-tense-go",
        }),
      ],
    });
    const search = screen.getByRole("searchbox", { name: "Buscar padrões" });
    const user = userEvent.setup();

    await user.type(search, "GOED");
    const byExample = itemsOf(patternList());
    await user.clear(search);
    await user.type(search, "preposições");
    const byCategory = itemsOf(patternList());

    expect(byExample).toHaveLength(1);
    expect(byExample[0]).toContain("Yesterday I goed home.");
    expect(byCategory).toHaveLength(1);
    expect(byCategory[0]).toContain("It depends of the release.");
    expect(history.location.search).toBe("");
  });

  it("says so when no pattern matches", async () => {
    await renderAt("/mistakes", NOTEBOOK);

    await userEvent.type(
      screen.getByRole("searchbox", { name: "Buscar padrões" }),
      "zzz"
    );

    expect(
      within(leftPage()).getByText("Nenhum padrão corresponde à busca.")
    ).toBeInTheDocument();
  });
});
