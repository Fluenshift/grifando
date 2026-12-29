// Leitura (`/leitura`, docs/adr/0062, #520, #521): the Learner reads an Article's excerpt with its
// credit in sight, does its Exercises and writes about it. The screen tests assert roles, labels
// and the Portuguese copy (docs/adr/0049).
import type {
  Article,
  Evaluation,
  GradedAttempt,
  NextArticle,
  PendingExercise,
} from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { AcademyRequestError } from "../features/academy/academy-client";
import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { MissingAIKeyError } from "../features/settings/ai-key-store";
import { createAppRouter } from "../router";
import { treinoAcademyClient } from "./-treino.fixtures";

const GIT: Article = {
  author: "Wikipedia contributors",
  excerpt: "Git is a distributed version control system.",
  id: "wikipedia:Git",
  licence: {
    name: "CC BY-SA 4.0",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  source: "wikipedia",
  tags: ["GIT"],
  title: "Git",
  url: "https://en.wikipedia.org/wiki/Git",
};

const PAPER: Article = {
  author: "Ada Example",
  excerpt: "We study merge conflicts in large repositories.",
  id: "arxiv:2612.00001",
  licence: {
    name: "CC0 1.0",
    url: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  source: "arxiv",
  tags: ["GIT"],
  title: "Merge Conflicts at Scale",
  url: "https://arxiv.org/abs/2612.00001",
};

const EXERCISE: PendingExercise = {
  id: "choice",
  pattern: null,
  prompt: {
    instruction: "Choose the correct sentence.",
    options: ["Git tracks change.", "Git tracks changes."],
    type: "MULTIPLE_CHOICE",
  },
  type: "MULTIPLE_CHOICE",
};

const GRADED: GradedAttempt = {
  attemptId: "attempt-1",
  exercise: {
    correctOptionIndex: 1,
    explanation: "Aqui o plural é necessário.",
    instruction: "Choose the correct sentence.",
    options: ["Git tracks change.", "Git tracks changes."],
    type: "MULTIPLE_CHOICE",
  },
  explanation: "Aqui o plural é necessário.",
  isCorrect: true,
};

const TEXT = "Git keep the history of a project.";

const EVALUATION: Evaluation = {
  band: "Clear",
  correctedText: "Git keeps the history of a project.",
  evaluatedAt: "2026-12-29T12:00:00.000Z",
  evaluatedEnglishWordCount: 7,
  findings: [],
  id: "evaluation-1",
  model: "judge-model",
  originalText: TEXT,
  provider: "test",
  rubricVersion: "1",
  score: 80,
  suggestions: [],
  summary: "Boa ideia, com um erro de concordância.",
  textKind: "other",
};

const found = (article: Article): NextArticle => ({
  article,
  status: "article",
});

type Options = NonNullable<Parameters<typeof treinoAcademyClient>[0]>;

const renderLeitura = async (options: Options) => {
  const academyClient = treinoAcademyClient(options);
  const router = createAppRouter({
    academyClient,
    evaluationClient: createInMemoryEvaluationClient({
      seededEvaluations: [EVALUATION],
    }),
    history: createMemoryHistory({ initialEntries: ["/leitura"] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  return { academyClient, router };
};

const press = async (name: string) => {
  await userEvent.click(await screen.findByRole("button", { name }));
};

const currentStep = () =>
  within(screen.getByRole("list", { name: "Etapas da leitura" }))
    .getAllByRole("listitem")
    .find((item) => item.getAttribute("aria-current") === "step");

// The credit an Article always carries: its link, author and licence (RD-14).
const expectCredit = () => {
  const page = screen.getByRole("region", { name: "Git" });
  expect(within(page).getByRole("link", { name: "Git" })).toHaveAttribute(
    "href",
    GIT.url
  );
  expect(
    within(page).getByRole("link", { name: "CC BY-SA 4.0" })
  ).toHaveAttribute("href", GIT.licence.url);
  expect(page).toHaveTextContent("Wikipedia contributors");
  expect(page).toHaveTextContent("Os exercícios são feitos deste trecho");
};

describe("/leitura", () => {
  it("opens on the Article that fits the Learner, with its excerpt and credit", async () => {
    const { academyClient } = await renderLeitura({
      articles: { next: [found(GIT)] },
    });

    expect(
      await screen.findByRole("heading", { level: 1, name: "Git" })
    ).toHaveAttribute("lang", "en");
    expect(screen.getByText(GIT.excerpt)).toHaveAttribute("lang", "en");
    expectCredit();
    expect(currentStep()).toHaveTextContent("Ler");
    expect(academyClient.nextArticleRequests).toStrictEqual([{}]);
    expect(screen.getByRole("link", { name: "Treino" })).toHaveAttribute(
      "aria-current",
      "page"
    );
  });

  it("asks a Learner with no Findings for a topic, and shows an advanced abstract", async () => {
    const { academyClient } = await renderLeitura({
      articles: { next: [{ status: "topic-needed" }, found(PAPER)] },
    });

    expect(
      await screen.findByRole("heading", { level: 1, name: "Leitura" })
    ).toBeVisible();
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Tema" }),
      "Git"
    );
    await userEvent.click(screen.getByRole("checkbox", { name: /Avançado/u }));
    await press("Buscar artigo");

    const page = await screen.findByRole("region", { name: PAPER.title });
    expect(page).toHaveTextContent("Resumo de Merge Conflicts at Scale");
    expect(page).not.toHaveTextContent("Os exercícios são feitos");
    expect(academyClient.nextArticleRequests[1]).toStrictEqual({
      advanced: true,
      skip: [],
      topic: "GIT",
    });
  });

  it("says plainly that a topic has no Article now, and keeps the choice", async () => {
    await renderLeitura({
      articles: { next: [{ status: "topic-needed" }, { status: "empty" }] },
    });
    await press("Buscar artigo");

    expect(
      await screen.findByText(
        "Nenhum artigo sobre Backend agora. Tente outro tema ou volte mais tarde."
      )
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Buscar artigo" })).toBeEnabled();
  });

  it("keeps the Article on the page when another cannot be fetched", async () => {
    await renderLeitura({
      articles: { next: [found(GIT), new AcademyRequestError(500)] },
    });
    await press("Buscar artigo");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não deu para buscar um artigo agora. Tente de novo."
    );
    expectCredit();
  });

  it("skips the Articles already seen, and starts over once one comes back", async () => {
    const { academyClient } = await renderLeitura({
      articles: { next: [found(GIT), found(GIT), found(PAPER)] },
    });
    await press("Buscar artigo");
    await press("Buscar artigo");
    await screen.findByRole("region", { name: PAPER.title });

    expect(
      academyClient.nextArticleRequests.map((request) => request.skip)
    ).toStrictEqual([undefined, [GIT.id], [GIT.id]]);
  });

  it("goes from reading to an Exercise to the writing, evaluated as practice about the Article", async () => {
    const { academyClient, router } = await renderLeitura({
      articles: {
        next: [found(GIT)],
        opened: [{ article: GIT, exercises: [EXERCISE] }],
      },
      exercises: { graded: { choice: GRADED }, pending: [] },
      practiceWriting: {
        evaluation: EVALUATION,
        naturalVersion: null,
        occurrences: [],
        status: "evaluated",
      },
    });

    await press("Fazer os exercícios");
    expect(currentStep()).toHaveTextContent("Praticar");
    await userEvent.click(
      await screen.findByRole("radio", { name: /Git tracks changes\./u })
    );
    await press("Conferir");
    expectCredit();
    await press("Concluir");
    expect(await screen.findByText(/Você acertou 1 de 1\./u)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Gerar mais exercícios" })
    ).not.toBeInTheDocument();

    await press("Escrever sobre o artigo");
    expect(currentStep()).toHaveTextContent("Escrever");
    await userEvent.type(
      screen.getByRole("textbox", { name: "Seu texto sobre o artigo" }),
      TEXT
    );
    await press("Avaliar");
    expect(
      await screen.findByRole("region", { name: "Versão corrigida" })
    ).toHaveTextContent("Git keeps the history of a project.");
    expectCredit();
    expect(academyClient.openRequests).toStrictEqual([GIT.id]);
    expect(academyClient.writeRequests).toStrictEqual([TEXT]);
    expect(academyClient.subjects).toStrictEqual([{ articleId: GIT.id }]);

    await userEvent.click(
      screen.getByRole("link", { name: "Abrir avaliação" })
    );
    expect(router.state.location.pathname).toBe("/evaluations/evaluation-1");
    expect(await screen.findByTestId("marked-text")).toHaveTextContent(TEXT);
  });

  it("starts no Exercise while another Article is being fetched", async () => {
    const waiting = Promise.withResolvers<NextArticle>();
    await renderLeitura({
      articles: { next: [found(GIT), waiting.promise] },
    });
    await press("Buscar artigo");

    expect(
      screen.getByRole("button", { name: "Fazer os exercícios" })
    ).toBeDisabled();
    waiting.resolve(found(PAPER));
    await screen.findByRole("region", { name: PAPER.title });
    expect(
      screen.getByRole("button", { name: "Fazer os exercícios" })
    ).toBeEnabled();
  });

  it("keeps the chosen topic, and moves focus to the step that opened", async () => {
    await renderLeitura({
      articles: {
        next: [{ status: "topic-needed" }, found(GIT)],
        opened: [{ article: GIT, exercises: [EXERCISE] }],
      },
    });
    await userEvent.selectOptions(
      await screen.findByRole("combobox", { name: "Tema" }),
      "Git"
    );
    await press("Buscar artigo");

    expect(await screen.findByRole("region", { name: "Ler" })).toHaveFocus();
    expect(screen.getByRole("combobox", { name: "Tema" })).toHaveValue("GIT");
    await press("Fazer os exercícios");
    expect(screen.getByRole("region", { name: "Praticar" })).toHaveFocus();
  });

  it("opens on a new Article when the Learner comes back", async () => {
    const { router } = await renderLeitura({
      articles: { next: [found(GIT), found(PAPER)] },
    });
    await screen.findByRole("region", { name: "Git" });
    await act(() => router.navigate({ to: "/speaking" }));
    await act(() => router.navigate({ to: "/leitura" }));

    expect(
      await screen.findByRole("region", { name: PAPER.title })
    ).toBeVisible();
  });

  it("asks for a key when the Article's Exercises are not written yet", async () => {
    await renderLeitura({
      articles: { next: [found(GIT)], opened: [new MissingAIKeyError()] },
    });
    await press("Fazer os exercícios");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Para gerar exercícios e explicações, falta uma chave de IA."
    );
    expectCredit();
  });
});
