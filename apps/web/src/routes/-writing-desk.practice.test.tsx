// Practice on the Writing Desk (ADR 0046, decision 3.3; #401): "É treino" on the strip sends the
// text to practice writing, as free writing at /write did, so it keeps the practice origin, stays
// out of Progress and is folded by the Academy as practice. Unmarked, the text goes to the Judge as
// work, with its Text Kind. Practice offers no Text Kind (TK-09).
import type {
  DeployProfile,
  Evaluation,
  PracticeWritingResult,
  TextKind,
} from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { AcademyRequestError } from "../features/academy/academy-client";
import { createInMemoryAcademyClient } from "../features/academy/in-memory-academy-client";
import type { EvaluationClient } from "../features/evaluations/evaluation-client";
import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

const evaluation: Evaluation = {
  band: "Clear",
  correctedText: "I went home.",
  evaluatedAt: "2026-03-05T12:00:00.000Z",
  evaluatedEnglishWordCount: 3,
  findings: [
    {
      category: "Verb form/tense",
      correction: "went",
      explanation: "Go tem passado irregular: went.",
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
  summary: "Um erro de forma verbal.",
  textKind: "other",
};

const evaluated: PracticeWritingResult = {
  evaluation,
  naturalVersion: "I went back home.",
  occurrences: [],
  status: "evaluated",
};

const READY = "Avaliação pronta: nota 76, faixa Claro, 1 erro e 0 sugestões.";

// The desk with an Academy client that answers `practiceWriting`, and an Evaluation client that
// keeps every work submission it receives.
const renderDesk = (
  practiceWriting: PracticeWritingResult | AcademyRequestError = evaluated,
  deployProfile: DeployProfile = "local"
) => {
  const academyClient = createInMemoryAcademyClient({ practiceWriting });
  const client = createInMemoryEvaluationClient();
  const submitted: (readonly [string, TextKind])[] = [];
  const evaluationClient: EvaluationClient = {
    ...client,
    evaluateWriting: (writingSample, textKind) => {
      submitted.push([writingSample, textKind]);
      return client.evaluateWriting(writingSample, textKind);
    },
  };
  render(
    <RouterProvider
      router={createAppRouter({
        academyClient,
        deployProfile,
        evaluationClient,
        history: createMemoryHistory({ initialEntries: ["/"] }),
      })}
    />
  );
  return { academyClient, submitted };
};

const practiceBox = () => screen.findByRole("checkbox", { name: "É treino" });

const evaluate = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(
    await screen.findByRole("textbox", { name: "Texto em inglês" }),
    "I goed home."
  );
  await user.click(screen.getByRole("button", { name: "Avaliar" }));
};

const waitUntilReady = () =>
  waitFor(() => {
    expect(screen.getByRole("status")).toHaveTextContent(READY);
  });

describe("practice on the Writing Desk", () => {
  test("offers É treino on the strip, unchecked, saying it stays out of Progress", async () => {
    renderDesk();

    const box = await practiceBox();
    expect(box).not.toBeChecked();
    expect(box).toHaveAccessibleDescription("não entra no Progresso");
  });

  test("sends a text marked as practice to practice writing, and the notebook dates it as Treino", async () => {
    const user = userEvent.setup();
    const { academyClient, submitted } = renderDesk();

    await user.click(await practiceBox());
    await evaluate(user);
    await waitUntilReady();

    expect(academyClient.writeRequests).toStrictEqual(["I goed home."]);
    expect(submitted).toStrictEqual([]);
    const left = screen.getByRole("region", { name: "Seu texto" });
    expect(within(left).getByText("Treino")).toBeInTheDocument();
    expect(within(left).getByTestId("marked-text")).toHaveTextContent(
      /^I goed/u
    );
  });

  test("sends an unmarked text to the Judge as work, with its Text Kind", async () => {
    const user = userEvent.setup();
    const { academyClient, submitted } = renderDesk();

    await user.click(await screen.findByRole("radio", { name: "Issue" }));
    await evaluate(user);

    await waitFor(() => {
      expect(submitted).toStrictEqual([["I goed home.", "issue"]]);
    });
    expect(academyClient.writeRequests).toStrictEqual([]);
  });

  test("offers no Text Kind for practice: the choice shows Outro and waits, then comes back (TK-09)", async () => {
    const user = userEvent.setup();
    renderDesk();

    await user.click(await screen.findByRole("radio", { name: "Prompt" }));
    await user.click(await practiceBox());
    const choice = screen.getByRole("group", { name: "Tipo de texto" });

    expect(choice).toBeDisabled();
    expect(within(choice).getByRole("radio", { name: "Outro" })).toBeChecked();

    await user.click(await practiceBox());

    expect(choice).toBeEnabled();
    expect(within(choice).getByRole("radio", { name: "Prompt" })).toBeChecked();
  });

  test("unchecks É treino after each Evaluation, and Revisar este texto brings a practice text back as practice", async () => {
    const user = userEvent.setup();
    renderDesk();

    await user.click(await practiceBox());
    await evaluate(user);
    await waitUntilReady();

    expect(await practiceBox()).not.toBeChecked();

    await user.click(
      screen.getByRole("button", { name: "Revisar este texto" })
    );

    expect(await practiceBox()).toBeChecked();
    expect(
      screen.getByRole("textbox", { name: "Texto em inglês" })
    ).toHaveValue("I goed home.");
  });

  test("keeps the Learner's Text Kind when Revisar este texto brings a practice text back", async () => {
    const user = userEvent.setup();
    renderDesk();

    await user.click(await screen.findByRole("radio", { name: "Prompt" }));
    await user.click(await practiceBox());
    await evaluate(user);
    await waitUntilReady();
    await user.click(
      screen.getByRole("button", { name: "Revisar este texto" })
    );
    await user.click(await practiceBox());

    expect(screen.getByRole("radio", { name: "Prompt" })).toBeChecked();
  });

  // Practice is where Grifando teaches, so a practice text keeps its corrected version (#486).
  test("keeps the corrected version of a practice text after its notes, and copies it", async () => {
    const user = userEvent.setup();
    renderDesk();

    await user.click(await practiceBox());
    await evaluate(user);
    await waitUntilReady();
    const right = screen.getByRole("region", { name: "Correções" });
    await user.click(within(right).getByRole("button", { name: "Copiar" }));

    expect(await navigator.clipboard.readText()).toBe("I went home.");
    expect(
      within(right).getByRole("button", { name: "Copiado" })
    ).toBeInTheDocument();
    expect(within(right).getByText("I went home.")).toHaveAttribute(
      "lang",
      "en"
    );
    expect(
      within(right)
        .getByRole("list", { name: "Erros e sugestões" })
        .compareDocumentPosition(
          within(right).getByRole("heading", { name: "Versão corrigida" })
        )
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  test.each([
    {
      answer: {
        evaluationId: "practice-1",
        message:
          "We couldn't analyze this writing right now. Your text has not been lost — you can try again.",
        status: "failed",
      } satisfies PracticeWritingResult,
      message: "O treino não pôde ser analisado agora. Tente de novo.",
      name: "the Trainer's Enrichment fails",
    },
    {
      answer: new AcademyRequestError(429, {
        error: "Too many requests. Try again in a minute.",
      }),
      message:
        "Muitos pedidos em pouco tempo. Espere um pouco e tente de novo.",
      name: "the server limits the requests",
    },
    {
      answer: new AcademyRequestError(503),
      message: "Não foi possível analisar o texto agora. Tente de novo.",
      name: "the practice route fails",
    },
  ])(
    "keeps the practice text and says so in Portuguese when $name",
    async ({ answer, message }) => {
      const user = userEvent.setup();
      renderDesk(answer);

      await user.click(await practiceBox());
      await evaluate(user);

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(
        "A avaliação falhou. Seu texto continua aqui."
      );
      expect(alert).toHaveTextContent(message);
      expect(alert).not.toHaveTextContent(/[Tt]ry again/u);
      expect(
        screen.getByRole("textbox", { name: "Texto em inglês" })
      ).toHaveValue("I goed home.");
      expect(
        screen.getByRole("button", { name: "Tentar de novo" })
      ).toBeEnabled();
    }
  );

  test.each([
    { code: "AI_KEY_REQUIRED", profile: "local" as const },
    { code: "AI_JUDGE_KEY_REQUIRED", profile: "hosted" as const },
  ])(
    "points to Configurações when $code answers practice in the $profile profile",
    async ({ code, profile }) => {
      const user = userEvent.setup();
      renderDesk(
        new AcademyRequestError(401, { code, error: "Set up a key." }),
        profile
      );

      await user.click(await practiceBox());
      await evaluate(user);

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(
        "Para avaliar seu texto, falta uma chave da OpenRouter."
      );
      expect(
        within(alert).getByRole("link", { name: "Configurar uma chave" })
      ).toHaveAttribute("href", "/settings");
    }
  );
});
