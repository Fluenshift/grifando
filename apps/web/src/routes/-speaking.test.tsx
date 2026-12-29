// Falar (`/speaking`, docs/adr/0063, #499): the browser's own recognition is a fake here, which the
// tests drive as Chrome does.
import type { Evaluation } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import type {
  Recognition,
  RecognitionEvent,
} from "../features/speech/local-recognition";
import { createAppRouter } from "../router";
import { treinoAcademyClient } from "./-treino.fixtures";

const SPOKEN = "Today I fix the build.";

const EVALUATION: Evaluation = {
  band: "Clear",
  correctedText: "Today I fixed the build.",
  evaluatedAt: "2026-12-29T12:00:00.000Z",
  evaluatedEnglishWordCount: 5,
  findings: [],
  id: "evaluation-1",
  model: "judge-model",
  originalText: SPOKEN,
  provider: "test",
  rubricVersion: "1",
  score: 80,
  suggestions: [],
  summary: "Quase lá.",
  textKind: "other",
};

// A recognition whose events the test sends.
interface FakeSpeech extends Recognition {
  readonly emit: {
    readonly end: () => void;
    readonly error: (event: { readonly error: string }) => void;
    readonly result: (event: RecognitionEvent) => void;
  };
}

// A browser whose English pack has this status; it keeps the recognitions the page starts.
const fakeBrowser = (status: string, installs = true) => {
  const started: FakeSpeech[] = [];
  class FakeRecognition implements FakeSpeech {
    static available = () => Promise.resolve(status);
    static install = () => Promise.resolve(installs);
    continuous = false;
    interimResults = false;
    lang = "";
    processLocally = false;
    emit: FakeSpeech["emit"] = {
      end: () => null,
      error: () => null,
      result: () => null,
    };
    abort = vi.fn();
    addEventListener = (type: string, listener: (event: never) => void) => {
      this.emit = { ...this.emit, [type]: listener };
    };
    start = () => {
      started.push(this);
    };
    stop = () => {
      this.emit.end();
    };
  }
  vi.stubGlobal("SpeechRecognition", FakeRecognition);
  return started;
};

const hear = (
  recognition: FakeSpeech | undefined,
  transcript: string,
  isFinal: boolean
) => {
  act(() => {
    recognition?.emit.result({
      resultIndex: 0,
      results: [{ 0: { transcript }, isFinal }],
    });
  });
};

const renderSpeaking = async () => {
  const academyClient = treinoAcademyClient({
    practiceWriting: {
      evaluation: EVALUATION,
      naturalVersion: null,
      occurrences: [],
      status: "evaluated",
    },
  });
  const router = createAppRouter({
    academyClient,
    evaluationClient: createInMemoryEvaluationClient(),
    history: createMemoryHistory({ initialEntries: ["/speaking"] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  return academyClient;
};

const button = (name: string) => screen.findByRole("button", { name });
const sheet = () => screen.getByRole("textbox", { name: "O que você disse" });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("/speaking", () => {
  it("writes down what is said on the machine, lets the Learner fix it, and evaluates only then", async () => {
    const started = fakeBrowser("available");
    const academyClient = await renderSpeaking();

    await userEvent.click(await button("Gravar"));
    const [recognition] = started;
    expect(recognition).toMatchObject({
      lang: "en-US",
      processLocally: true,
    });
    expect(screen.getByText(/Gravando · faltam 60 s/u)).toBeVisible();
    hear(recognition, "today I fix", false);
    expect(screen.getByText("today I fix")).toBeVisible();
    expect(sheet()).toHaveValue("");
    hear(recognition, "Today I fix the bill", true);
    expect(await button("Avaliar")).toBeDisabled();
    await userEvent.click(await button("Parar"));

    expect(sheet()).toHaveValue("Today I fix the bill");
    expect(academyClient.writeRequests).toStrictEqual([]);
    await userEvent.clear(sheet());
    await userEvent.type(sheet(), SPOKEN);
    await userEvent.click(await button("Avaliar"));

    expect(await screen.findByText("Texto falado")).toBeVisible();
    expect(academyClient.writeRequests).toStrictEqual([SPOKEN]);
  });

  it("adds a second recording to the first", async () => {
    const started = fakeBrowser("available");
    await renderSpeaking();

    await userEvent.click(await button("Gravar"));
    hear(started[0], "First part.", true);
    await userEvent.click(await button("Parar"));
    await userEvent.click(await button("Gravar mais"));
    hear(started[1], "Second part.", true);

    expect(sheet()).toHaveValue("First part. Second part.");
  });

  it("says why a recording stopped", async () => {
    const started = fakeBrowser("available");
    await renderSpeaking();
    await userEvent.click(await button("Gravar"));
    act(() => {
      started[0]?.emit.error({ error: "not-allowed" });
      started[0]?.emit.end();
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "O navegador não liberou o microfone."
    );
  });

  it.each([
    ["installs", true, "Gravar"],
    ["fails to install", false, "Baixar o pacote de inglês"],
  ] as const)(
    "offers the browser's English pack, which %s",
    async (_case, installs, next) => {
      fakeBrowser("downloadable", installs);
      await renderSpeaking();
      await userEvent.click(await button("Baixar o pacote de inglês"));

      expect(await button(next)).toBeEnabled();
    }
  );

  it("tells a browser that would send the audio away that it cannot record, and still takes text", async () => {
    // As the browsers without on-device recognition: the API is there, `available` is not.
    vi.stubGlobal("SpeechRecognition", vi.fn());
    await renderSpeaking();

    expect(await screen.findByRole("note")).toHaveTextContent(
      "Este navegador não transcreve fala no seu computador"
    );
    expect(
      screen.queryByRole("button", { name: "Gravar" })
    ).not.toBeInTheDocument();
    await userEvent.type(sheet(), SPOKEN);
    expect(await button("Avaliar")).toBeEnabled();
  });
});
