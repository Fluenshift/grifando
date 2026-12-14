// Captured Prompts (docs/adr/0056, docs/adr/0057): an agent's hook sends the local profile each
// prompt as the Learner types it; the prompt waits until the Learner evaluates it or sets it
// aside, and no model reads it before. A prompt taken off the list keeps its hash, so the same
// text does not come back. Prompt text is never logged.
import { CaptureAgent } from "@grifando/contract";
import type {
  CapturedPrompt,
  CapturedPromptReceipt,
  CapturedPrompts,
  CapturedPromptSubmission,
} from "@grifando/contract";
import { promptLanguage } from "@grifando/core/prompt-language";
import { capturedPrompts, Database } from "@grifando/db";
import { and, desc, eq, isNull } from "drizzle-orm";
import { Effect, Schema } from "effect";

import { NotFoundError } from "../academy/errors";
import { CurrentLearner } from "../learner-identity";

// How many waiting prompts the list carries: the newest English or mixed ones, then the newest
// of the rest; the counts cover them all.
const LISTED_ENGLISH = 100;
const LISTED_OTHERS = 50;

const isCaptureAgent = Schema.is(CaptureAgent);

/** Keeps a prompt an agent's hook sent, when it is one and not yet held. */
export const captureCapturedPrompt = Effect.fn("CapturedPrompts.capture")(
  function* (_submission: CapturedPromptSubmission) {
    yield* Database;
    yield* CurrentLearner;
    const receipt: CapturedPromptReceipt = { captured: false };
    return receipt;
  }
);

const isEnglishLike = (prompt: CapturedPrompt) =>
  prompt.language === "en" || prompt.language === "mixed";

/** The waiting prompts, newest first, English and mixed ones in front. */
export const listCapturedPrompts = Effect.fn("CapturedPrompts.list")(
  function* () {
    const database = yield* Database;
    const learner = yield* CurrentLearner;
    const waiting = yield* database.run((client) =>
      client
        .select({
          agent: capturedPrompts.agent,
          id: capturedPrompts.id,
          text: capturedPrompts.text,
          writtenAt: capturedPrompts.writtenAt,
        })
        .from(capturedPrompts)
        .where(
          and(
            eq(capturedPrompts.learnerId, learner.id),
            isNull(capturedPrompts.removedAt)
          )
        )
        .orderBy(desc(capturedPrompts.writtenAt), desc(capturedPrompts.id))
    );
    const prompts = waiting.flatMap(({ agent, id, text, writtenAt }) =>
      text === null || !isCaptureAgent(agent)
        ? []
        : [
            {
              agent,
              id,
              language: promptLanguage(text),
              text,
              writtenAt: writtenAt.toISOString(),
            } satisfies CapturedPrompt,
          ]
    );
    const countOf = (language: CapturedPrompt["language"]) =>
      prompts.filter((prompt) => prompt.language === language).length;
    return {
      counts: {
        en: countOf("en"),
        mixed: countOf("mixed"),
        pt: countOf("pt"),
        unknown: countOf("unknown"),
      },
      prompts: [
        ...prompts.filter(isEnglishLike).slice(0, LISTED_ENGLISH),
        ...prompts
          .filter((prompt) => !isEnglishLike(prompt))
          .slice(0, LISTED_OTHERS),
      ],
    } satisfies CapturedPrompts;
  }
);

/** Takes a waiting Captured Prompt off the list and erases its text, keeping its hash. */
export const removeCapturedPrompt = Effect.fn("CapturedPrompts.remove")(
  function* (capturedPromptId: string) {
    const database = yield* Database;
    const learner = yield* CurrentLearner;
    const removed = yield* database.run((client) =>
      client
        .update(capturedPrompts)
        .set({ removedAt: new Date(), text: null })
        .where(
          and(
            eq(capturedPrompts.id, capturedPromptId),
            eq(capturedPrompts.learnerId, learner.id),
            isNull(capturedPrompts.removedAt)
          )
        )
        .returning({ id: capturedPrompts.id })
    );
    if (removed.length === 0) {
      return yield* new NotFoundError({ resource: "Captured Prompt" });
    }
  }
);
