// An Academy client for the screen tests of a Treino screen, whose loader also reads the Treino's
// right page (#404, #406): today's challenge, an empty dashboard, no pending Exercise and an empty
// Mistake Notebook, with any other fixture a test names.
import type { AcademyDashboard, DailyChallenge } from "@grifando/contract";

import { createInMemoryAcademyClient } from "../features/academy/in-memory-academy-client";

export const TREINO_CHALLENGE: DailyChallenge = {
  promptText:
    "Explain what an API is to someone with no programming background.",
  promptType: "DAILY_CHALLENGE",
};

export const TREINO_DASHBOARD: AcademyDashboard = {
  dailyChallenge: TREINO_CHALLENGE,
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

export const treinoAcademyClient = (
  options: Parameters<typeof createInMemoryAcademyClient>[0] = {}
) =>
  createInMemoryAcademyClient({
    academyDashboard: TREINO_DASHBOARD,
    dailyChallenge: TREINO_CHALLENGE,
    exercises: { pending: [] },
    mistakeNotebook: {
      breakdown: { allTime: [], last30Days: [] },
      patterns: [],
    },
    ...options,
  });
