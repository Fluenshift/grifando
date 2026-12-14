// The application shell's header (#417): Treino is the current page on every screen of the
// Treino, the Treino home and each screen it opens, and only there.
import type { AcademyDashboard, DailyChallenge } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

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

// An Academy client that answers what every Treino screen loads.
const academyClient = () =>
  createInMemoryAcademyClient({
    academyDashboard: DASHBOARD,
    dailyChallenge: CHALLENGE,
    exercises: { pending: [] },
    mistakeNotebook: {
      breakdown: { allTime: [], last30Days: [] },
      patterns: [],
    },
  });

// The labels of the primary navigation's links marked as the current page, once the screen at
// the URL has loaded.
const currentPagesAt = async (url: string) => {
  const router = createAppRouter({
    academyClient: academyClient(),
    deployProfile: "local",
    evaluationClient: createInMemoryEvaluationClient(),
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);

  return within(
    await screen.findByRole("navigation", { name: "Navegação principal" })
  )
    .getAllByRole("link")
    .filter((link) => link.getAttribute("aria-current") === "page")
    .map((link) => link.textContent);
};

describe("Header", () => {
  test.each([
    "/academy",
    "/today",
    "/exercises",
    "/write?mode=daily",
    "/mistakes",
    "/explain-code",
    "/technical",
    "/interview",
  ])("marks Treino as the current page at %s", async (url) => {
    expect(await currentPagesAt(url)).toStrictEqual(["Treino"]);
  });

  test.each([
    ["/", "Escrever"],
    ["/evaluations", "Histórico"],
    ["/progress", "Progresso"],
    ["/setup", "Configurações"],
  ])("marks only its own link at %s", async (url, label) => {
    expect(await currentPagesAt(url)).toStrictEqual([label]);
  });
});
