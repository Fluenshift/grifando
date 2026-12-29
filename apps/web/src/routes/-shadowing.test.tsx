// Repetir em voz alta (`/shadowing`, docs/adr/0063, #500), with the browser's voices and recorder
// faked.
import type { Evaluation } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";
import { treinoAcademyClient } from "./-treino.fixtures";

const EVALUATION: Evaluation = {
  band: "Clear",
  correctedText: "The app depends on the token service. It is fine.",
  evaluatedAt: "2026-12-29T12:00:00.000Z",
  evaluatedEnglishWordCount: 10,
  findings: [
    {
      category: "Preposition",
      correction: "depends on",
      explanation: "Depend pede on.",
      originalText: "depends of",
      severity: "Minor",
    },
  ],
  id: "evaluation-1",
  model: "judge-model",
  originalText: "The app depends of the token service. It is fine.",
  provider: "test",
  rubricVersion: "1",
  score: 80,
  suggestions: [],
  summary: "Quase lá.",
  textKind: "other",
};

const spoken: { lang: string; rate: number; text: string }[] = [];

const stubVoices = (
  voices: readonly { readonly lang: string; readonly localService: boolean }[]
) => {
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    vi.fn(function utterance(
      this: { rate: number; text: string },
      text: string
    ) {
      this.text = text;
    })
  );
  vi.stubGlobal("speechSynthesis", {
    addEventListener: vi.fn(),
    cancel: vi.fn(),
    getVoices: () => voices,
    removeEventListener: vi.fn(),
    speak: ({ lang, rate, text }: (typeof spoken)[number]) => {
      spoken.push({ lang, rate, text });
    },
  });
};

const stubRecorder = (allowed = true) => {
  const track = { stop: vi.fn() };
  vi.stubGlobal("navigator", {
    ...navigator,
    mediaDevices: {
      getUserMedia: () =>
        allowed
          ? Promise.resolve({ getTracks: () => [track] })
          : Promise.reject(new Error("denied")),
    },
  });
  class FakeRecorder extends EventTarget {
    mimeType = "audio/webm";
    start = vi.fn();
    stop = () => {
      this.dispatchEvent(new Event("stop"));
    };
  }
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  return track;
};

const renderShadowing = async (evaluations: readonly Evaluation[]) => {
  const router = createAppRouter({
    academyClient: treinoAcademyClient(),
    evaluationClient: createInMemoryEvaluationClient({
      seededEvaluations: evaluations,
    }),
    history: createMemoryHistory({ initialEntries: ["/shadowing"] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { level: 1, name: "Repetir em voz alta" });
};

beforeEach(() => {
  spoken.length = 0;
  URL.createObjectURL = () => "blob:voice";
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("/shadowing", () => {
  it("reads a corrected sentence, plain and slowly, with a voice of the machine", async () => {
    stubVoices([
      { lang: "en-US", localService: false },
      { lang: "pt-BR", localService: true },
      { lang: "en-GB", localService: true },
    ]);
    stubRecorder();
    await renderShadowing([EVALUATION]);

    expect(
      screen.getByRole("list", { name: "Frases para repetir" })
    ).toHaveTextContent("The app depends on the token service.");
    expect(screen.queryByText("It is fine.")).not.toBeInTheDocument();
    // By keyboard alone.
    screen.getByRole("button", { name: "Ouvir a frase 1" }).focus();
    await userEvent.keyboard("{Enter}{Tab}{Enter}");

    const text = "The app depends on the token service.";
    expect(spoken).toStrictEqual([
      { lang: "en-GB", rate: 1, text },
      { lang: "en-GB", rate: 0.6, text },
    ]);
  });

  it("records the Learner's voice, plays it back and lets the microphone go", async () => {
    stubVoices([{ lang: "en-US", localService: true }]);
    const track = stubRecorder();
    await renderShadowing([EVALUATION]);

    await userEvent.click(
      screen.getByRole("button", { name: "Gravar sua voz na frase 1" })
    );
    expect(
      screen.getByRole("button", { name: "Ouvir a frase 1" })
    ).toBeDisabled();
    await userEvent.click(
      screen.getByRole("button", { name: "Parar a gravação da frase 1" })
    );

    expect(await screen.findByLabelText("Sua voz na frase 1")).toHaveAttribute(
      "src",
      "blob:voice"
    );
    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  it("says when the microphone is refused, and lets the Learner try again", async () => {
    stubVoices([{ lang: "en-US", localService: true }]);
    stubRecorder(false);
    await renderShadowing([EVALUATION]);
    await userEvent.click(
      screen.getByRole("button", { name: "Gravar sua voz na frase 1" })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não deu para gravar."
    );
    expect(
      screen.getByRole("button", { name: "Gravar sua voz na frase 1" })
    ).toBeEnabled();
  });

  it("never reads with a remote voice, and says what is missing", async () => {
    stubVoices([{ lang: "en-US", localService: false }]);
    await renderShadowing([EVALUATION]);

    expect(
      screen.getByText(/não tem uma voz em inglês instalada/u)
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Ouvir a frase 1" })
    ).toBeDisabled();
    expect(screen.getByText(/não grava sua voz aqui/u)).toBeVisible();
  });

  it("sends a Learner with no corrected sentence to write", async () => {
    await renderShadowing([]);

    expect(
      screen.getByRole("link", { name: "Escrever um texto" })
    ).toHaveAttribute("href", "/");
  });
});
