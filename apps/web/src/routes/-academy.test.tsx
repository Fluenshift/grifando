// The Treino home (`/academy`) in Caderno grifado (docs/adr/0054, #404): the smaller Academy home
// of ADR 0046, decision 3.2, in place of the Overview dashboard. The left page holds today's
// challenge; the right page the Exercises, three Mistake Patterns to review and the other Treino
// modes. No Mastery Level and no Recall on screen: Recall still picks the patterns, as those due
// first. The interface speaks Portuguese (docs/adr/0048).
import type {
  AcademyDashboard,
  MistakeNotebook,
  NotebookPattern,
  PendingExercise,
} from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { createInMemoryAcademyClient } from "../features/academy/in-memory-academy-client";
import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";

const DAY = 24 * 60 * 60 * 1000;

const daysAgo = (days: number) =>
  new Date(Date.now() - days * DAY).toISOString();

const dashboard: AcademyDashboard = {
  dailyChallenge: {
    promptText:
      "Last night's deploy was rolled back. Tell your team what happened.",
    promptType: "DAILY_CHALLENGE",
  },
  dueCount: 2,
  findingTrend: {
    samples: [],
    window: {
      evaluatedEnglishWordCount: 0,
      evaluationCount: 0,
      findingCount: 0,
      findingRate: null,
    },
  },
  progress: {
    exerciseAccuracy: null,
    exercisesCompleted: 3,
    writingSamplesCompleted: 4,
  },
  recentPatterns: [],
  recentWriting: [],
  recommendation: null,
  weakAreas: [],
};

const pattern = (
  id: string,
  fields: Partial<NotebookPattern>
): NotebookPattern => ({
  category: "PREPOSITIONS",
  due: false,
  exampleCorrection: `${id} right`,
  exampleOriginal: `${id} wrong`,
  fading: false,
  id,
  l1Transfer: false,
  lastSeenAt: daysAgo(0),
  masteryLevel: "ACTIVE",
  occurrenceCount: 1,
  ...fields,
});

// The notebook's order: the most frequent first. Two patterns are due for review.
const notebook: MistakeNotebook = {
  breakdown: { allTime: [], last30Days: [] },
  patterns: [
    pattern("fix", {
      category: "SUBJECT_VERB_AGREEMENT",
      exampleCorrection: "This PR fixes",
      exampleOriginal: "This PR fix",
      masteryLevel: "IMPROVING",
      occurrenceCount: 9,
    }),
    pattern("depend", {
      due: true,
      exampleCorrection: "depend on",
      exampleOriginal: "depend of",
      l1Transfer: true,
      occurrenceCount: 6,
    }),
    pattern("sense", {
      category: "PRONOUNS",
      due: true,
      exampleCorrection: "if it makes sense",
      exampleOriginal: "if make sense",
      fading: true,
      lastSeenAt: daysAgo(6),
      masteryLevel: "MASTERED",
      occurrenceCount: 4,
    }),
    pattern("cover", {
      exampleCorrection: "to cover",
      exampleOriginal: "for to cover",
      occurrenceCount: 2,
    }),
    pattern("information", {
      category: "COUNTABLE_UNCOUNTABLE",
      exampleCorrection: "information",
      exampleOriginal: "an information",
      lastSeenAt: daysAgo(1),
    }),
  ],
};

const pending = (id: string): PendingExercise => ({
  id,
  pattern: null,
  prompt: {
    instruction: "Choose the right preposition.",
    options: ["on", "of"],
    type: "MULTIPLE_CHOICE",
  },
  type: "MULTIPLE_CHOICE",
});

const renderHome = ({
  academyDashboard = dashboard,
  mistakeNotebook = notebook,
  pendingExercises = [pending("one"), pending("two")],
}: {
  readonly academyDashboard?: AcademyDashboard;
  readonly mistakeNotebook?: MistakeNotebook;
  readonly pendingExercises?: readonly PendingExercise[];
} = {}) =>
  render(
    <RouterProvider
      router={createAppRouter({
        academyClient: createInMemoryAcademyClient({
          academyDashboard,
          exercises: { pending: pendingExercises },
          mistakeNotebook,
        }),
        evaluationClient: createInMemoryEvaluationClient(),
        history: createMemoryHistory({ initialEntries: ["/academy"] }),
      })}
    />
  );

const region = (name: string) => screen.findByRole("region", { name });

const textOf = (element: Element) =>
  (element.textContent ?? "").replaceAll(/\s+/gu, " ").trim();

// The text of each part of a list item, in order: a count's number shows once, and its
// words are for screen readers.
const partsOf = (item: Element) =>
  [...item.children]
    .map((child) => textOf(child))
    .filter((part) => part !== "");

describe("the Treino home", () => {
  it("opens on today's challenge, with Começar a escrever", async () => {
    renderHome();
    const challenge = await region("Desafio de hoje");

    expect(
      within(challenge).getByRole("heading", {
        level: 1,
        name: "Desafio de hoje",
      })
    ).toBeInTheDocument();
    expect(within(challenge).getByText(/^Treino · /u)).toBeInTheDocument();
    expect(
      within(challenge).getByText(
        "Last night's deploy was rolled back. Tell your team what happened."
      )
    ).toHaveAttribute("lang", "en");
    expect(
      within(challenge).getByRole("link", { name: "Começar a escrever" })
    ).toHaveAttribute("href", "/today");
  });

  it("offers the ready Exercises, and says how many the Learner did", async () => {
    renderHome();
    const exercises = await region("Exercícios");

    expect(exercises).toHaveTextContent(
      "2 prontos, feitos dos seus erros. Você já fez 3."
    );
    expect(
      within(exercises).getByRole("link", { name: "Continuar" })
    ).toHaveAttribute("href", "/exercises");
  });

  it("says when no Exercise is ready", async () => {
    renderHome({ pendingExercises: [] });
    const exercises = await region("Exercícios");

    expect(exercises).toHaveTextContent(
      "Nenhum exercício pronto agora. Eles saem dos erros dos seus textos."
    );
    expect(
      within(exercises).getByRole("link", { name: "Abrir exercícios" })
    ).toHaveAttribute("href", "/exercises");
  });

  it("picks three Mistake Patterns to review, those due first, each corrected in pen with how many times it came back", async () => {
    renderHome();
    const review = await region("Para revisar");

    expect(
      within(review)
        .getAllByRole("listitem")
        .map((item) => partsOf(item))
    ).toStrictEqual([
      [
        "depend of depend on",
        "Preposições · vem do português · última vez hoje",
        "6× vezes nos seus textos",
      ],
      [
        "if make sense if it makes sense",
        "Pronomes · última vez há 6 dias",
        "4× vezes nos seus textos",
      ],
      [
        "This PR fix This PR fixes",
        "Concordância verbal · última vez hoje",
        "9× vezes nos seus textos",
      ],
    ]);
    expect(within(review).getByText("depend of").tagName).toBe("S");
    expect(
      within(review).getByText("depend on").closest("[lang]")
    ).toHaveAttribute("lang", "en");
    expect(
      within(review).getByRole("link", {
        name: "Abrir o caderno inteiro, com os 5 padrões",
      })
    ).toHaveAttribute("href", "/mistakes");
  });

  it("writes yesterday as ontem", async () => {
    renderHome({
      mistakeNotebook: {
        ...notebook,
        patterns: [
          pattern("information", {
            category: "COUNTABLE_UNCOUNTABLE",
            exampleCorrection: "information",
            exampleOriginal: "an information",
            lastSeenAt: daysAgo(1),
          }),
        ],
      },
    });
    const review = await region("Para revisar");

    expect(review).toHaveTextContent("Contável/incontável · última vez ontem");
    expect(within(review).getByRole("listitem")).toHaveTextContent(
      "1× vez nos seus textos"
    );
    expect(
      within(review).getByRole("link", {
        name: "Abrir o caderno inteiro, com 1 padrão",
      })
    ).toHaveAttribute("href", "/mistakes");
  });

  it("shows no Mastery Level and no Recall", async () => {
    renderHome();
    const review = await region("Para revisar");

    expect(review).not.toHaveTextContent(
      /Domínio|Ativo|Melhorando|Dominado|Fixação|enfraquecendo/u
    );
  });

  it("says so while the Mistake Notebook is empty", async () => {
    renderHome({
      mistakeNotebook: { ...notebook, patterns: [] },
      pendingExercises: [],
    });
    const review = await region("Para revisar");

    expect(review).toHaveTextContent(
      "Nenhum erro anotado ainda. Avalie um texto para começar o caderno."
    );
    expect(within(review).queryByRole("listitem")).not.toBeInTheDocument();
    expect(
      within(review).getByRole("link", { name: "Abrir o caderno de erros" })
    ).toHaveAttribute("href", "/mistakes");
  });

  it("lists the other Treino modes", async () => {
    renderHome();
    const others = await region("Outros treinos");

    expect(
      within(others)
        .getAllByRole("listitem")
        .map((item) => partsOf(item))
    ).toStrictEqual([
      ["Leitura", "Leia um trecho em inglês, pratique e escreva sobre ele"],
      ["Explicar código", "Cole um trecho e explique em inglês"],
      ["Temas técnicos", "14 áreas, de Backend a System Design"],
      ["Entrevista", "Perguntas e réplicas, por escrito"],
      ["Falar", "Um minuto sobre seu dia, transcrito no navegador"],
      ["Repetir em voz alta", "Ouça suas frases corrigidas e grave sua voz"],
    ]);
    expect(
      within(others)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
    ).toStrictEqual([
      "/leitura",
      "/explain-code",
      "/technical",
      "/interview",
      "/speaking",
      "/shadowing",
    ]);
  });

  it("lays the challenge on the left page, before the right page", async () => {
    renderHome();
    const challenge = await region("Desafio de hoje");

    expect(challenge.compareDocumentPosition(await region("Exercícios"))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    expect(screen.queryByRole("navigation", { name: "Academy" })).toBeNull();
  });

  it("joins the primary navigation, where Treino is the current page", async () => {
    renderHome();
    await region("Desafio de hoje");
    const navigation = screen.getByRole("navigation", {
      name: "Navegação principal",
    });

    expect(
      within(navigation).getByRole("link", { name: "Treino" })
    ).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Grifando" })).toHaveAttribute(
      "href",
      "/"
    );
  });
});
