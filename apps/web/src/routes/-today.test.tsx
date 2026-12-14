// Today (`/today`) takes the Treino home's notebook (docs/adr/0054, #404): today's challenge and
// its session on the left page, writing and then a review, and the Treino on the right page. Ported
// from Grifando's characterization of its /today page (74dbb9f,
// migration/characterization/grifando/files/src/app/pages.characterization.test.ts), which hands
// TodaySession today's challenge. Under docs/adr/0025 the route test of apps/server checks the
// challenge and its bias; this screen test checks what the page renders from the challenge it
// reads. Practice writing and the Exercise inside the session move to Caderno grifado with #405
// and #406.
import type {
  AcademyDashboard,
  DailyChallenge,
  GradedAttempt,
  NotebookPattern,
  PendingExercise,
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

const API_CHALLENGE: DailyChallenge = {
  promptText:
    "Explain what an API is to someone with no programming background.",
  promptType: "DAILY_CHALLENGE",
};

const dashboard: AcademyDashboard = {
  dailyChallenge: API_CHALLENGE,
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

// An Academy client that answers what Today's notebook reads, with an empty Mistake Notebook.
const academyClientFor = ({
  dailyChallenge = API_CHALLENGE,
  generated,
  graded,
  patterns = [],
  practiceWriting,
  sampleLimits,
}: {
  readonly dailyChallenge?: DailyChallenge;
  readonly generated?: readonly PendingExercise[] | AcademyRequestError;
  readonly graded?: Readonly<Record<string, GradedAttempt>>;
  readonly patterns?: readonly NotebookPattern[];
  readonly practiceWriting?: PracticeWritingResult;
  readonly sampleLimits?: SampleLimits;
} = {}) =>
  createInMemoryAcademyClient({
    academyDashboard: dashboard,
    dailyChallenge,
    exercises: {
      pending: [],
      ...(generated ? { generated } : {}),
      ...(graded ? { graded } : {}),
    },
    mistakeNotebook: {
      breakdown: { allTime: [], last30Days: [] },
      patterns,
    },
    ...(practiceWriting ? { practiceWriting } : {}),
    ...(sampleLimits ? { sampleLimits } : {}),
  });

const renderToday = (
  academyClient: ReturnType<typeof createInMemoryAcademyClient>
) =>
  render(
    <RouterProvider
      router={createAppRouter({
        academyClient,
        evaluationClient: createInMemoryEvaluationClient(),
        history: createMemoryHistory({ initialEntries: ["/today"] }),
      })}
    />
  );

const challengePage = () =>
  screen.findByRole("region", { name: "Desafio de hoje" });

describe("/today", () => {
  it("lays today's challenge and its session on the left page, and the Treino on the right", async () => {
    const plain = renderToday(academyClientFor());
    const page = await challengePage();

    expect(
      within(page).getByRole("heading", { level: 1, name: "Desafio de hoje" })
    ).toBeInTheDocument();
    expect(within(page).getByText(API_CHALLENGE.promptText)).toHaveAttribute(
      "lang",
      "en"
    );
    const [write, review] = within(
      within(page).getByRole("list", { name: "Etapas do treino" })
    ).getAllByRole("listitem");
    expect(write).toHaveTextContent("1 Escrever");
    expect(write).toHaveAttribute("aria-current", "step");
    expect(review).toHaveTextContent("2 Revisar");
    expect(review).not.toHaveAttribute("aria-current");
    expect(
      within(page).getByRole("textbox", { name: "Your answer" })
    ).toBeInTheDocument();
    // The page shows the prompt once: the sheet no longer repeats it beside itself.
    expect(within(page).getAllByText(API_CHALLENGE.promptText)).toHaveLength(1);
    expect(
      await screen.findByRole("region", { name: "Exercícios" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Para revisar" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Outros treinos" })
    ).toBeInTheDocument();
    plain.unmount();

    renderToday(
      academyClientFor({
        dailyChallenge: {
          promptText:
            "Describe a bug you recently solved and how you found the root cause.",
          promptType: "DAILY_CHALLENGE",
        },
      })
    );
    expect(await challengePage()).toHaveTextContent(
      "Describe a bug you recently solved and how you found the root cause."
    );
  });
});

// Grifando's TodaySession (74dbb9f): after today's writing, the review opens a practice set that
// starts with the patterns of that writing (docs/adr/0025, decision 5).
// Today's writing, evaluated, as the review that follows it reads it.
const TODAY_WRITING: PracticeWritingResult = {
  evaluation: {
    band: "Natural",
    correctedText: "An API lets programs talk.",
    evaluatedAt: "2026-03-05T12:00:00.000Z",
    evaluatedEnglishWordCount: 5,
    findings: [],
    id: "today-1",
    model: "judge-model",
    originalText: "An API lets programs talk.",
    provider: "test",
    rubricVersion: "1",
    score: 100,
    suggestions: [],
    summary: "No errors found.",
    textKind: "other",
  },
  naturalVersion: null,
  occurrences: [],
  status: "evaluated",
};

// A pattern due for review, and the review's Exercise that practices it.
const DEPEND_PATTERN: NotebookPattern = {
  category: "PREPOSITIONS",
  due: true,
  exampleCorrection: "depend on",
  exampleOriginal: "depend of",
  fading: false,
  id: "depend",
  l1Transfer: true,
  lastSeenAt: "2026-03-04T12:00:00.000Z",
  masteryLevel: "ACTIVE",
  occurrenceCount: 6,
};

const BLANK_TEMPLATE =
  "The release depends ______ the database migration finishing first.";

const DEPEND_BLANK: PendingExercise = {
  id: "blank",
  pattern: {
    category: "PREPOSITIONS",
    exampleCorrection: "depend on",
    exampleOriginal: "depend of",
    l1Transfer: true,
    occurrenceCount: 6,
    occurrences: [],
    sentence: null,
  },
  prompt: {
    instruction: "Complete the sentence with the missing word.",
    template: BLANK_TEMPLATE,
    type: "FILL_BLANK",
  },
  type: "FILL_BLANK",
};

const GRADED_DEPEND_BLANK: GradedAttempt = {
  attemptId: "attempt-blank",
  exercise: {
    acceptableAnswers: ["on"],
    explanation: "Use on after depend.",
    instruction: "Complete the sentence with the missing word.",
    template: BLANK_TEMPLATE,
    type: "FILL_BLANK",
  },
  explanation: "Use on after depend.",
  isCorrect: false,
};

// Writes today's challenge and goes on to its review. The review lays a new spread, whose
// challenge page it returns.
const reviewTodaysWriting = async (page: HTMLElement) => {
  await userEvent.type(
    within(page).getByRole("textbox", { name: "Your answer" }),
    "An API lets programs talk."
  );
  await userEvent.click(
    within(page).getByRole("button", { name: "Get feedback" })
  );
  await userEvent.click(
    await within(page).findByRole("button", { name: "Ir para a revisão" })
  );
  return challengePage();
};

describe("/today review", () => {
  it("goes on to a review that opens with the patterns of today's writing", async () => {
    const client = academyClientFor({
      generated: [],
      practiceWriting: TODAY_WRITING,
    });
    renderToday(client);
    const page = await reviewTodaysWriting(await challengePage());

    const [, review] = within(
      within(page).getByRole("list", { name: "Etapas do treino" })
    ).getAllByRole("listitem");
    expect(review).toHaveAttribute("aria-current", "step");
    expect(
      await within(page).findByRole("heading", {
        level: 2,
        name: "Nenhum exercício para fazer agora",
      })
    ).toBeVisible();
    expect(client.generationRequests).toEqual([
      { afterEvaluationId: "today-1" },
    ]);
  });

  // The review practices the patterns most due, the ones Para revisar lists with their
  // corrections, so during the review the right page takes the Exercise's notes (AR-09, #428).
  it("keeps every correction off the page until the review's Exercise is answered", async () => {
    renderToday(
      academyClientFor({
        generated: [DEPEND_BLANK],
        graded: { blank: GRADED_DEPEND_BLANK },
        patterns: [DEPEND_PATTERN],
        practiceWriting: TODAY_WRITING,
      })
    );
    const writing = await challengePage();
    expect(
      await screen.findByRole("region", { name: "Para revisar" })
    ).toHaveTextContent("depend on");
    const page = await reviewTodaysWriting(writing);
    await within(page).findByRole("textbox", { name: "Sua resposta" });

    expect(
      screen.queryByRole("region", { name: "Para revisar" })
    ).not.toBeInTheDocument();
    expect(screen.queryByText("depend on")).not.toBeInTheDocument();
    const notes = screen.getByRole("region", { name: "Nos seus textos" });
    expect(
      within(notes).getByRole("region", { name: "O padrão" })
    ).toHaveTextContent("Preposições");

    await userEvent.type(
      within(page).getByRole("textbox", { name: "Sua resposta" }),
      "of"
    );
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );

    expect(
      await within(
        within(notes).getByRole("region", { name: "O padrão" })
      ).findByText("depend on")
    ).toBeInTheDocument();
  });

  it("retries the review of today's writing when its generation fails", async () => {
    const client = academyClientFor({
      generated: new AcademyRequestError(503, {
        code: "AI_UNAVAILABLE",
        error: "The AI provider is busy right now.",
      }),
      practiceWriting: TODAY_WRITING,
    });
    renderToday(client);
    const page = await reviewTodaysWriting(await challengePage());

    expect(await within(page).findByRole("alert")).toHaveTextContent(
      "O provedor de IA está ocupado agora. Tente de novo em um minuto."
    );
    await userEvent.click(
      within(page).getByRole("button", { name: "Tentar de novo" })
    );

    await within(page).findByRole("alert");
    expect(client.generationRequests).toEqual([
      { afterEvaluationId: "today-1" },
      { afterEvaluationId: "today-1" },
    ]);
  });
});

// Under docs/adr/0006 the Deploy Profile's caps size today's sheet too (#196).
describe("/today sheet caps", () => {
  it("stops today's sheet at the Deploy Profile's character cap", async () => {
    renderToday(
      academyClientFor({
        sampleLimits: {
          codeMaxCharacters: null,
          sampleMaxBytes: 32_768,
          sampleMaxCharacters: 4000,
        },
      })
    );
    const page = await challengePage();

    expect(
      within(page).getByRole("textbox", { name: "Your answer" })
    ).toHaveAttribute("maxlength", "4000");
  });
});
