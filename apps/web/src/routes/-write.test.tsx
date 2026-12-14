// /write in Caderno grifado (docs/adr/0054, #406): a Practice Prompt on the Treino's notebook, the
// prompt and its sheet on the left page and the Treino on the right, then the text's results on the
// same page. Ported from Grifando's characterization of its /write page (74dbb9f,
// migration/characterization/grifando/files/src/app/pages.characterization.test.ts), which takes
// its challenge and heading from the query. Under docs/adr/0025 the SPA reads `promptId` and
// `mode` from its own URL: a technical prompt comes from the bank of packages/core, and the daily
// challenge from the Academy client, whose route test covers /today. The screen tests assert
// roles, labels and the Portuguese copy (docs/adr/0049).
import type {
  AcademyDashboard,
  DailyChallenge,
  DeployProfile,
  Evaluation,
  PracticeWritingResult,
  SampleLimits,
} from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { AcademyRequestError } from "../features/academy/academy-client";
import { createInMemoryAcademyClient } from "../features/academy/in-memory-academy-client";
import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";

const CHALLENGE: DailyChallenge = {
  promptText:
    "Explain what an API is to someone with no programming background.",
  promptType: "DAILY_CHALLENGE",
};

const DASHBOARD: AcademyDashboard = {
  dailyChallenge: CHALLENGE,
  dueCount: 0,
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
    exercisesCompleted: 0,
    writingSamplesCompleted: 0,
  },
  recentPatterns: [],
  recentWriting: [],
  recommendation: null,
  weakAreas: [],
};

// An Academy client that answers what the page loads: the prompt and the Treino's right page.
const academyClientFor = ({
  practiceWriting,
  sampleLimits,
}: {
  readonly practiceWriting?: PracticeWritingResult | AcademyRequestError;
  readonly sampleLimits?: SampleLimits;
} = {}) =>
  createInMemoryAcademyClient({
    academyDashboard: DASHBOARD,
    dailyChallenge: CHALLENGE,
    exercises: { pending: [] },
    mistakeNotebook: {
      breakdown: { allTime: [], last30Days: [] },
      patterns: [],
    },
    ...(practiceWriting ? { practiceWriting } : {}),
    ...(sampleLimits ? { sampleLimits } : {}),
  });

// Opens a URL once its route has loaded.
const renderAt = async (
  url: string,
  {
    academyClient = academyClientFor(),
    deployProfile = "local",
  }: {
    readonly academyClient?: ReturnType<typeof academyClientFor>;
    readonly deployProfile?: DeployProfile;
  } = {}
) => {
  const router = createAppRouter({
    academyClient,
    deployProfile,
    evaluationClient: createInMemoryEvaluationClient(),
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  return router;
};

// The page's heading, where the URL led, and what the route loaded.
const read = async (url: string) => {
  const router = await renderAt(url);
  return {
    loaderData: router.state.matches.find((match) => match.routeId === "/write")
      ?.loaderData,
    path: router.state.location.pathname,
    title: screen.getByRole("heading", { level: 1 }).textContent,
  };
};

describe("/write", () => {
  // Free writing merged into the Writing Desk, which marks a text as practice (ADR 0046, #401).
  it("leads free writing, with no Practice Prompt, to the Writing Desk", async () => {
    expect(await read("/write")).toEqual({
      loaderData: undefined,
      path: "/",
      title: "Novo texto",
    });
  });

  it("leads an unknown technical prompt to the Writing Desk", async () => {
    expect(await read("/write?promptId=missing")).toMatchObject({
      path: "/",
      title: "Novo texto",
    });
  });

  it("lays a technical prompt and its sheet on the left page, and the Treino on the right", async () => {
    expect(await read("/write?promptId=backend-1")).toMatchObject({
      loaderData: {
        practicePrompt: {
          promptText:
            "Explain the difference between synchronous and asynchronous request handling.",
          promptType: "TECHNICAL",
          technicalCategory: "BACKEND",
        },
      },
      path: "/write",
      title: "Tema técnico",
    });
    const left = screen.getByRole("region", { name: "Tema técnico" });
    expect(within(left).getByText("Treino · Backend")).toBeInTheDocument();
    expect(
      within(left).getByText(
        "Explain the difference between synchronous and asynchronous request handling."
      )
    ).toHaveAttribute("lang", "en");
    expect(
      within(left).getByRole("textbox", { name: "Sua resposta" })
    ).toHaveAttribute("lang", "en");
    expect(
      within(left).getByRole("button", { name: "Avaliar" })
    ).toBeDisabled();
    expect(
      screen.getByRole("region", { name: "Exercícios" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Outros treinos" })
    ).toBeInTheDocument();
  });

  it("takes the daily challenge from the Academy client", async () => {
    expect(await read("/write?mode=daily")).toMatchObject({
      loaderData: { practicePrompt: CHALLENGE },
      path: "/write",
      title: "Desafio de hoje",
    });
    expect(
      within(screen.getByRole("region", { name: "Desafio de hoje" })).getByText(
        CHALLENGE.promptText
      )
    ).toHaveAttribute("lang", "en");
  });
});

// Practice writing at /write answers a Practice Prompt: free writing moved to the Writing Desk.
const PROMPT_URL = "/write?promptId=backend-1";

const evaluation: Evaluation = {
  band: "Clear",
  correctedText: "I went home.",
  evaluatedAt: "2026-03-05T12:00:00.000Z",
  evaluatedEnglishWordCount: 3,
  findings: [
    {
      byteEnd: 6,
      byteStart: 2,
      category: "Verb form/tense",
      correction: "went",
      explanation: "'Go' has an irregular past: 'went'.",
      originalText: "goed",
      severity: "Moderate",
    },
  ],
  id: "practice-1",
  model: "judge-model",
  originalText: "I goed home.",
  provider: "test",
  rubricVersion: "1",
  score: 76,
  suggestions: [],
  summary: "One verb form mistake.",
  textKind: "other",
};

const evaluated: PracticeWritingResult = {
  evaluation,
  occurrences: [
    {
      category: "VERB_TENSE",
      correctedSpan: "went",
      example: "I went home early.",
      explanation: "'Go' has an irregular past: 'went'.",
      findingPosition: 0,
      id: "occurrence-1",
      l1Transfer: true,
      originalSpan: "goed",
      severity: "ERROR",
    },
  ],
  naturalVersion: "I went back home.",
  status: "evaluated",
};

// Opens a technical prompt and answers it.
const renderWrite = async (
  practiceWriting: PracticeWritingResult | AcademyRequestError,
  deployProfile: DeployProfile = "local"
) => {
  const client = academyClientFor({ practiceWriting });
  await renderAt(PROMPT_URL, { academyClient: client, deployProfile });
  const page = screen.getByRole("main");
  await userEvent.type(
    within(page).getByRole("textbox", { name: "Sua resposta" }),
    "I goed home."
  );
  await userEvent.click(within(page).getByRole("button", { name: "Avaliar" }));
  return { client, page };
};

// The notes under the results: one per Error, Suggestion and Dica de naturalidade.
const notesOf = (page: HTMLElement) =>
  within(
    within(page).getByRole("list", { name: "Erros e sugestões" })
  ).getAllByRole("listitem");

// Grifando's WritingCoach and WritingResults (74dbb9f), ported from source under docs/adr/0025,
// decision 5, onto a practice Evaluation as docs/adr/0026 decides, on the notebook (#406).
describe("/write practice writing", () => {
  it("evaluates the answer and shows its results on the same page", async () => {
    const { client, page } = await renderWrite(evaluated);

    const results = await within(page).findByRole("region", {
      name: "Seu texto",
    });
    expect(client.writeRequests).toEqual(["I goed home."]);
    expect(
      within(results).getByText("1 erro · 0 sugestões")
    ).toBeInTheDocument();
    expect(
      within(results).getByText("Nota 76 de 100, faixa Claro")
    ).toBeInTheDocument();
    expect(within(results).getByTestId("marked-text")).toHaveTextContent(
      /^I goed.*home\.$/u
    );
    expect(results).toHaveTextContent("One verb form mistake.");
    const [note] = notesOf(page);
    expect(note).toHaveTextContent("Erro 1");
    expect(note).toHaveTextContent("'Go' has an irregular past: 'went'.");
    expect(note).toHaveTextContent("Exemplo: I went home early.");
    expect(
      within(note as HTMLElement).getByText("Vem do português")
    ).toBeInTheDocument();
    expect(
      within(page).getByRole("region", { name: "Versão corrigida" })
    ).toHaveTextContent("I went home.");
    expect(
      within(page).getByRole("link", { name: "Abrir avaliação" })
    ).toHaveAttribute("href", "/evaluations/practice-1");
  });

  it("notes a Finding the Enrichment left without an Occurrence", async () => {
    const { page } = await renderWrite({
      evaluation: {
        ...evaluation,
        findings: [
          {
            byteEnd: 6,
            byteStart: 2,
            category: "Clarity",
            correction: "went",
            explanation: "Say what happened plainly.",
            originalText: "goed",
            severity: "Minor",
          },
        ],
      },
      naturalVersion: null,
      occurrences: [],
      status: "evaluated",
    });
    await within(page).findByRole("region", { name: "Seu texto" });

    const [note] = notesOf(page);
    expect(note).toHaveTextContent("Say what happened plainly.");
    expect(
      within(note as HTMLElement).getByText("Clareza")
    ).toBeInTheDocument();
    expect(note).not.toHaveTextContent("Exemplo");
  });

  it("shows the Trainer's natural version under the corrected version", async () => {
    const { page } = await renderWrite(evaluated);
    await within(page).findByRole("region", { name: "Seu texto" });

    const natural = within(page).getByRole("region", {
      name: "Versão natural",
    });
    expect(natural).toHaveTextContent(
      "Como um falante fluente diria a mesma ideia: uma opção, não a única certa."
    );
    expect(within(natural).getByText("I went back home.")).toHaveAttribute(
      "lang",
      "en"
    );
  });

  it("leaves out the natural version when the Enrichment recorded none", async () => {
    const { page } = await renderWrite({ ...evaluated, naturalVersion: null });
    await within(page).findByRole("region", { name: "Seu texto" });

    expect(
      within(page).getByRole("region", { name: "Versão corrigida" })
    ).toBeVisible();
    expect(
      within(page).queryByRole("region", { name: "Versão natural" })
    ).toBeNull();
  });

  it("writes each Naturalness Note as a Dica de naturalidade, after the Errors", async () => {
    const { page } = await renderWrite({
      ...evaluated,
      occurrences: [
        ...evaluated.occurrences,
        {
          category: "UNNATURAL_PHRASING",
          correctedSpan: "I got home",
          example: "I got home late.",
          explanation: "'Got home' is what a fluent speaker would say.",
          findingPosition: null,
          id: "note-1",
          l1Transfer: false,
          originalSpan: "I goed home",
          severity: "UNNATURAL",
        },
      ],
    });
    await within(page).findByRole("region", { name: "Seu texto" });

    const [, tip] = notesOf(page);
    expect(tip).toHaveTextContent("Dica de naturalidade");
    expect(tip).toHaveTextContent("I goed home");
    expect(tip).toHaveTextContent("I got home");
    expect(tip).toHaveTextContent(
      "'Got home' is what a fluent speaker would say."
    );
    expect(tip).toHaveTextContent("Exemplo: I got home late.");
  });

  it("starts over on the same page with an empty sheet", async () => {
    const { page } = await renderWrite(evaluated);
    await userEvent.click(
      await within(page).findByRole("button", {
        name: "Escrever outro texto",
      })
    );

    expect(
      within(page).getByRole("textbox", { name: "Sua resposta" })
    ).toHaveValue("");
  });

  // Vocabulary left the product (ADR 0046), and with it the only link a note held.
  it("links nowhere from a note", async () => {
    const { page } = await renderWrite(evaluated);
    await within(page).findByRole("region", { name: "Seu texto" });

    expect(
      within(
        within(page).getByRole("list", { name: "Erros e sugestões" })
      ).queryAllByRole("link")
    ).toStrictEqual([]);
  });

  it("keeps the text and says so in Portuguese when the Enrichment fails", async () => {
    const { page } = await renderWrite({
      evaluationId: "practice-1",
      message:
        "We couldn't analyze this writing right now. Your text has not been lost — you can try again.",
      status: "failed",
    });

    expect(await within(page).findByRole("alert")).toHaveTextContent(
      "Não deu para analisar este texto agora. Seu texto continua aqui: tente de novo."
    );
    expect(
      within(page).getByRole("textbox", { name: "Sua resposta" })
    ).toHaveValue("I goed home.");
  });

  it("points to setup when the Trainer has no key", async () => {
    const { page } = await renderWrite(
      new AcademyRequestError(401, {
        code: "AI_KEY_REQUIRED",
        error: "Set up your AI key to get feedback.",
      })
    );

    expect(await within(page).findByRole("alert")).toHaveTextContent(
      "Para receber correções, falta uma chave de IA."
    );
    expect(
      within(page).getByRole("link", { name: "Configurar uma chave" })
    ).toHaveAttribute("href", "/setup");
  });

  // The hosted Judge runs on the visitor's OpenRouter key (docs/adr/0035).
  it("points to the key page when the hosted Judge has no OpenRouter key", async () => {
    const { page } = await renderWrite(
      new AcademyRequestError(401, {
        code: "AI_JUDGE_KEY_REQUIRED",
        error:
          "Set up an OpenRouter key in Settings to get feedback on your writing.",
      }),
      "hosted"
    );

    expect(
      await within(page).findByRole("link", { name: "Configurar uma chave" })
    ).toHaveAttribute("href", "/settings");
  });

  it("keeps the text and says so in Portuguese for any other failure", async () => {
    const { page } = await renderWrite(new AcademyRequestError(503));

    expect(await within(page).findByRole("alert")).toHaveTextContent(
      "Não deu para avaliar este texto agora. Seu texto continua aqui."
    );
    expect(
      within(page).getByRole("textbox", { name: "Sua resposta" })
    ).toHaveValue("I goed home.");
  });
});

// The sheet a /write page offers under a Deploy Profile with these caps.
const sheetUnder = async (limits: SampleLimits) => {
  await renderAt(PROMPT_URL, {
    academyClient: academyClientFor({ sampleLimits: limits }),
  });
  const page = screen.getByRole("main");
  return {
    page,
    sheet: within(page).getByRole("textbox", { name: "Sua resposta" }),
  };
};

// Grifando's sheet stopped at its public site's 5000 characters; under docs/adr/0006 the Deploy
// Profile's caps size it (#196).
describe("/write sheet caps", () => {
  it("stops the sheet at the Deploy Profile's character cap, and counts up to it", async () => {
    const { page, sheet } = await sheetUnder({
      codeMaxCharacters: null,
      sampleMaxBytes: 32_768,
      sampleMaxCharacters: 4000,
    });

    expect(sheet).toHaveAttribute("maxlength", "4000");
    expect(within(page).getByText("0 / 4000")).toBeVisible();
  });

  it("leaves the sheet without a character cap when the Deploy Profile has none", async () => {
    const { page, sheet } = await sheetUnder({
      codeMaxCharacters: null,
      sampleMaxBytes: 32_768,
      sampleMaxCharacters: null,
    });
    await userEvent.type(sheet, "I goed home.");

    expect(sheet).not.toHaveAttribute("maxlength");
    expect(within(page).getByText("12 caracteres")).toBeVisible();
  });
});
