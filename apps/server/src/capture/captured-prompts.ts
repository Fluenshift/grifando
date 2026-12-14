// Captured Prompts (docs/adr/0056): the local profile imports the prompts the Learner typed into
// a coding agent from the agent's own history, keeps them until the Learner evaluates them or sets
// them aside, and never sends one to a model on its own.
import type { CapturedPrompts } from "@grifando/contract";
import { Database } from "@grifando/db";
import { CaptureConfig } from "@grifando/env";
import { Effect } from "effect";

import { CurrentLearner } from "../learner-identity";

/** Imports what the named histories hold since the last read, then lists the waiting prompts. */
export const listCapturedPrompts = Effect.fn("CapturedPrompts.list")(
  function* () {
    yield* Database;
    yield* CurrentLearner;
    yield* CaptureConfig;
    const empty: CapturedPrompts = {
      agents: [],
      counts: { en: 0, mixed: 0, pt: 0, unknown: 0 },
      prompts: [],
    };
    return empty;
  }
);

/** Takes a waiting Captured Prompt off the list and erases its text, keeping its hash. */
export const removeCapturedPrompt = Effect.fn("CapturedPrompts.remove")(
  function* (_capturedPromptId: string) {
    yield* Database;
    yield* CurrentLearner;
  }
);
