// Coletados, the local profile's Captured Prompts (docs/adr/0056, #450): the prompts the Learner
// typed into a coding agent, which no model reads until the Learner evaluates one. In Portuguese
// (docs/adr/0048), the prompts themselves marked as the language they are in.
import type {
  CapturedPrompts,
  DeployProfile,
  EvaluationSubmissionResult,
  SetupStatus,
  TextKind,
} from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { EvaluationClient } from "../features/evaluations/evaluation-client";
import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import type { InMemoryEvaluationScenario } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";

const WAITING: CapturedPrompts = {
  counts: { en: 1, mixed: 1, pt: 1, unknown: 0 },
  prompts: [
    {
      agent: "claude-code",
      id: "captured-1",
      language: "en",
      text: "Why does the build fail on CI?",
      writtenAt: "2026-12-14T18:36:15.000Z",
    },
    {
      agent: "codex",
      id: "captured-2",
      language: "mixed",
      text: "rode o build e see if the tests pass",
      writtenAt: "2026-12-13T10:00:00.000Z",
    },
    {
      agent: "claude-code",
      id: "captured-3",
      language: "pt",
      text: "Corrige o teste que está falhando por favor.",
      writtenAt: "2026-12-14T19:00:00.000Z",
    },
  ],
  suggested: [],
};

const CONFIGURED: SetupStatus = {
  configured: true,
  dataLocation: "./.data/pglite",
  model: "openai/gpt-5.6-terra",
  provider: "OpenRouter",
  rubricVersion: "2-provisional",
};

interface Submission {
  readonly text: string;
  readonly textKind: TextKind;
}

const renderCaptured = ({
  attempts = [],
  capturedPrompts = WAITING,
  deployProfile = "local",
  evaluateWriting,
  setupStatus = CONFIGURED,
}: {
  readonly attempts?: readonly InMemoryEvaluationScenario[];
  readonly capturedPrompts?: CapturedPrompts;
  readonly deployProfile?: DeployProfile;
  readonly evaluateWriting?: () => Promise<EvaluationSubmissionResult>;
  readonly setupStatus?: SetupStatus;
} = {}) => {
  const inMemory = createInMemoryEvaluationClient({
    attempts,
    capturedPrompts,
    setupStatus,
  });
  const submissions: Submission[] = [];
  const client: EvaluationClient = {
    ...inMemory,
    evaluateWriting: (text, textKind) => {
      submissions.push({ text, textKind });
      return evaluateWriting === undefined
        ? inMemory.evaluateWriting(text, textKind)
        : evaluateWriting();
    },
  };
  const router = createAppRouter({
    deployProfile,
    evaluationClient: client,
    history: createMemoryHistory({ initialEntries: ["/captured"] }),
  });
  render(<RouterProvider router={router} />);
  return { client, router, submissions };
};

const englishItems = async () =>
  within(await screen.findByRole("region", { name: "Em inglês" })).getAllByRole(
    "listitem"
  );

const itemTexts = (items: readonly HTMLElement[]) =>
  items.map((item) => within(item).getByTestId("prompt-text").textContent);

describe("Coletados", () => {
  // Coletados reads the time once per load, to say how long a prompt has waited (#479).
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-15T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("lists the waiting English prompts newest first, with their agent and day", async () => {
    renderCaptured();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Coletados" })
    ).toBeVisible();
    expect(
      screen.getByText(
        "Os prompts que você digita nos seus agentes de código chegam aqui pelo hook do Grifando, na hora em que você os envia. Nenhum vai para um modelo até você pedir: Avaliar envia o prompt como um texto do tipo Prompt."
      )
    ).toBeVisible();
    const items = await englishItems();
    expect(itemTexts(items)).toStrictEqual([
      "Why does the build fail on CI?",
      "rode o build e see if the tests pass",
    ]);
    expect(
      within(items[0] ?? document.body).getByTestId("prompt-text")
    ).toHaveAttribute("lang", "en");
    expect(items[0]).toHaveTextContent("Claude Code · 14 de dez. de 2026");
    expect(items[1]).toHaveTextContent(
      "Codex · 13 de dez. de 2026 · misturado"
    );
    const english = screen.getByRole("region", { name: "Em inglês" });
    expect(english).toHaveTextContent("2 esperando");
    expect(english).not.toHaveTextContent("mais recentes");
  });

  it("keeps the Portuguese and unknown prompts apart, out of sight until asked for", async () => {
    renderCaptured();

    const others = await screen.findByText(
      "Em português (1) ou sem idioma claro (0)"
    );
    const portuguese = screen.getByText(
      "Corrige o teste que está falhando por favor."
    );
    expect(portuguese).not.toBeVisible();
    expect(portuguese).toHaveAttribute("lang", "pt-BR");

    await userEvent.click(others);

    expect(portuguese).toBeVisible();
  });

  it("evaluates a prompt as a Prompt, takes it off the list and opens its Evaluation", async () => {
    const { client, router, submissions } = renderCaptured();
    const [first] = await englishItems();

    await userEvent.click(
      within(first ?? document.body).getByRole("button", { name: "Avaliar" })
    );

    await waitFor(() => {
      expect(router.state.location.pathname).toMatch(/^\/evaluations\/.+/u);
    });
    expect(submissions).toStrictEqual([
      { text: "Why does the build fail on CI?", textKind: "prompt" },
    ]);
    const left = await client.listCapturedPrompts();
    expect(left.prompts.map(({ id }) => id)).toStrictEqual([
      "captured-2",
      "captured-3",
    ]);
  });

  it("holds every action while a prompt is evaluated", async () => {
    const { promise } = Promise.withResolvers<EvaluationSubmissionResult>();
    renderCaptured({ evaluateWriting: () => promise });
    const [first, second] = await englishItems();

    await userEvent.click(
      within(first ?? document.body).getByRole("button", { name: "Avaliar" })
    );

    expect(
      await within(first ?? document.body).findByRole("button", {
        name: "Avaliando…",
      })
    ).toBeDisabled();
    expect(
      within(second ?? document.body).getByRole("button", { name: "Avaliar" })
    ).toBeDisabled();
    expect(
      within(second ?? document.body).getByRole("button", {
        name: "Deixar de lado",
      })
    ).toBeDisabled();
  });

  it("sets a prompt aside", async () => {
    const { client } = renderCaptured();
    const [first] = await englishItems();

    await userEvent.click(
      within(first ?? document.body).getByRole("button", {
        name: "Deixar de lado",
      })
    );

    await waitFor(async () => {
      expect(itemTexts(await englishItems())).toStrictEqual([
        "rode o build e see if the tests pass",
      ]);
    });
    const left = await client.listCapturedPrompts();
    expect(left.prompts.map(({ id }) => id)).toStrictEqual([
      "captured-2",
      "captured-3",
    ]);
  });

  it("says why an evaluation failed, and keeps the prompt", async () => {
    const { router } = renderCaptured({
      evaluateWriting: () => Promise.reject(new TypeError("Failed to fetch")),
    });
    const [first] = await englishItems();

    await userEvent.click(
      within(first ?? document.body).getByRole("button", { name: "Avaliar" })
    );

    expect(
      await within(first ?? document.body).findByRole("alert")
    ).toHaveTextContent(
      "Não foi possível falar com o servidor. Confira a conexão e tente de novo."
    );
    expect(router.state.location.pathname).toBe("/captured");
    expect(itemTexts(await englishItems())).toHaveLength(2);
  });

  it("says when a prompt has no English to evaluate, and keeps it", async () => {
    renderCaptured({ attempts: [{ kind: "no-english" }] });
    const [first] = await englishItems();

    await userEvent.click(
      within(first ?? document.body).getByRole("button", { name: "Avaliar" })
    );

    expect(
      await within(first ?? document.body).findByRole("alert")
    ).toHaveTextContent("Não há inglês para avaliar neste prompt.");
    expect(itemTexts(await englishItems())).toHaveLength(2);
  });

  it("asks for the provider's key before any evaluation", async () => {
    renderCaptured({ setupStatus: { ...CONFIGURED, configured: false } });
    const [first] = await englishItems();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Falta configurar o provedor."
    );
    expect(
      screen.getByRole("link", { name: "Abrir Configurações" })
    ).toHaveAttribute("href", "/settings");
    expect(
      within(first ?? document.body).getByRole("button", { name: "Avaliar" })
    ).toBeDisabled();
    expect(
      within(first ?? document.body).getByRole("button", {
        name: "Deixar de lado",
      })
    ).toBeEnabled();
  });

  it("says how to install the hook while nothing was captured", async () => {
    renderCaptured({
      capturedPrompts: {
        counts: { en: 0, mixed: 0, pt: 0, unknown: 0 },
        prompts: [],
        suggested: [],
      },
    });

    const empty = await screen.findByRole("region", {
      name: "Nenhum prompt coletado ainda",
    });
    expect(empty).toHaveTextContent(
      "Instale o hook nos seus agentes. Na pasta do Grifando, depois de pnpm build:"
    );
    expect(
      within(empty).getByText(
        "node apps/server/dist/grifando.mjs hook install claude-code"
      ).tagName
    ).toBe("CODE");
    expect(empty).toHaveTextContent(
      "Para o Codex, troque claude-code por codex."
    );
    expect(
      within(empty).getByText(
        "node apps/server/dist/grifando.mjs service install"
      ).tagName
    ).toBe("CODE");
    expect(
      screen.queryByRole("region", { name: "Em inglês" })
    ).not.toBeInTheDocument();
  });

  it("says so when no English prompt is waiting", async () => {
    renderCaptured({
      capturedPrompts: {
        counts: { en: 0, mixed: 0, pt: 1, unknown: 0 },
        prompts: WAITING.prompts.filter(({ language }) => language === "pt"),
        suggested: [],
      },
    });

    expect(
      await screen.findByRole("region", { name: "Em inglês" })
    ).toHaveTextContent("Nenhum prompt em inglês esperando.");
  });

  it("says how many wait beyond the newest ones it shows", async () => {
    renderCaptured({
      capturedPrompts: {
        ...WAITING,
        counts: { en: 1498, mixed: 87, pt: 1, unknown: 0 },
      },
    });

    expect(
      await screen.findByRole("region", { name: "Em inglês" })
    ).toHaveTextContent("1.585 esperando; aqui estão os mais recentes.");
  });

  // The Evaluation is stored and paid for: a failed removal must not hide it, nor invite a second
  // Evaluation of the same prompt (#456).
  it("opens the Evaluation even when the prompt cannot be taken off the list", async () => {
    const inMemory = createInMemoryEvaluationClient({
      capturedPrompts: WAITING,
      setupStatus: CONFIGURED,
    });
    const router = createAppRouter({
      deployProfile: "local",
      evaluationClient: {
        ...inMemory,
        removeCapturedPrompt: () =>
          Promise.reject(new TypeError("Failed to fetch")),
      },
      history: createMemoryHistory({ initialEntries: ["/captured"] }),
    });
    render(<RouterProvider router={router} />);
    const [first] = await englishItems();

    await userEvent.click(
      within(first ?? document.body).getByRole("button", { name: "Avaliar" })
    );

    await waitFor(() => {
      expect(router.state.location.pathname).toMatch(/^\/evaluations\/.+/u);
    });
  });

  it("only refreshes the list when a prompt set aside was already gone", async () => {
    const { client } = renderCaptured();
    const [first] = await englishItems();
    await client.removeCapturedPrompt("captured-1");

    await userEvent.click(
      within(first ?? document.body).getByRole("button", {
        name: "Deixar de lado",
      })
    );

    await waitFor(async () => {
      expect(itemTexts(await englishItems())).toStrictEqual([
        "rode o build e see if the tests pass",
      ]);
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  // Turning capture off keeps what was stored; the Learner still evaluates or sets it aside.
  it("counts the Portuguese and the unknown prompts apart, and says it lists the newest", async () => {
    renderCaptured({
      capturedPrompts: {
        ...WAITING,
        counts: { en: 1, mixed: 1, pt: 1200, unknown: 30 },
      },
    });

    await userEvent.click(
      await screen.findByText("Em português (1.200) ou sem idioma claro (30)")
    );

    expect(screen.getByText("Aqui estão os mais recentes.")).toBeVisible();
  });

  // Portuguese prompts are no longer kept (#462): the group says what it holds.
  it("names the group of prompts with no clear language alone when no Portuguese one is kept", async () => {
    renderCaptured({
      capturedPrompts: {
        counts: { en: 1, mixed: 0, pt: 0, unknown: 1 },
        prompts: [
          ...WAITING.prompts.filter(({ language }) => language === "en"),
          {
            agent: "codex",
            id: "captured-9",
            language: "unknown",
            text: "Refactor src/app.ts handler now",
            writtenAt: "2026-12-14T19:00:00.000Z",
          },
        ],
        suggested: [],
      },
    });

    expect(await screen.findByText("Sem idioma claro (1)")).toBeVisible();
  });

  // ADR 0059: the prompts most worth evaluating come first, each listed once.
  it("puts the Suggested Prompts under Vale avaliar, and leaves them out of the English group", async () => {
    renderCaptured({
      capturedPrompts: { ...WAITING, suggested: WAITING.prompts.slice(0, 1) },
    });

    const suggested = await screen.findByRole("region", {
      name: "Vale avaliar",
    });
    expect(suggested).toHaveTextContent(
      "Os prompts em inglês com mais palavras fora dos trechos de código."
    );
    expect(
      within(suggested).getByText("Why does the build fail on CI?")
    ).toBeVisible();
    expect(
      within(suggested).getByRole("button", { name: "Avaliar" })
    ).toBeEnabled();
    const english = screen.getByRole("region", { name: "Em inglês" });
    expect(english).not.toHaveTextContent("Why does the build fail on CI?");
    expect(english).not.toHaveTextContent("mais recentes");
  });

  it("shows no Vale avaliar while nothing is suggested", async () => {
    renderCaptured();

    await screen.findByRole("region", { name: "Em inglês" });

    expect(
      screen.queryByRole("region", { name: "Vale avaliar" })
    ).not.toBeInTheDocument();
  });

  it("takes a Suggested Prompt off Vale avaliar once set aside", async () => {
    renderCaptured({
      capturedPrompts: { ...WAITING, suggested: WAITING.prompts.slice(0, 1) },
    });

    const suggested = await screen.findByRole("region", {
      name: "Vale avaliar",
    });
    await userEvent.click(
      within(suggested).getByRole("button", { name: "Deixar de lado" })
    );

    await waitFor(() => {
      expect(
        screen.queryByRole("region", { name: "Vale avaliar" })
      ).not.toBeInTheDocument();
    });
  });

  // ADR 0059: no prompt expires; one that has waited long says so.
  it("marks a prompt that has waited 14 days or more with how long it has waited", async () => {
    vi.setSystemTime(new Date("2026-12-29T12:00:00.000Z"));
    renderCaptured({
      capturedPrompts: {
        ...WAITING,
        prompts: [
          ...WAITING.prompts.filter(({ id }) => id === "captured-1"),
          {
            agent: "codex",
            id: "captured-7",
            language: "en",
            text: "Please rename the helper before the release.",
            writtenAt: "2026-12-15T13:00:00.000Z",
          },
          {
            agent: "codex",
            id: "captured-8",
            language: "en",
            text: "Please rename the helper now.",
            writtenAt: "2026-12-28T09:00:00.000Z",
          },
        ],
      },
    });

    const items = await englishItems();

    expect(items[0]).toHaveTextContent(
      "Claude Code · 14 de dez. de 2026 · esperando há 14 dias"
    );
    expect(items[1]).not.toHaveTextContent("esperando");
    expect(items[2]).not.toHaveTextContent("esperando");
  });

  // The hosted profile captures nothing (docs/adr/0056).
  it("sends the hosted profile to the Writing Desk", async () => {
    const { router } = renderCaptured({ deployProfile: "hosted" });

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/");
    });
  });
});
