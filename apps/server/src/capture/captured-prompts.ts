// Captured Prompts (docs/adr/0056, docs/adr/0057): an agent's hook sends the local profile each
// prompt as the Learner types it; the prompt waits until the Learner evaluates it or sets it
// aside, and no model reads it before. A prompt taken off the list keeps its hash, so the same
// text does not come back. Prompt text is never logged.
import { createHash, randomUUID } from "node:crypto";

import { CaptureAgent } from "@grifando/contract";
import type {
  CapturedPrompt,
  CapturedPromptReceipt,
  CapturedPrompts,
  CapturedPromptSubmission,
} from "@grifando/contract";
import { carriesCredential } from "@grifando/core/credential";
import { promptLanguage } from "@grifando/core/prompt-language";
import { suggestedPrompts } from "@grifando/core/suggested-prompt";
import { typedPromptText } from "@grifando/core/typed-prompt";
import { capturedPrompts, Database, learners } from "@grifando/db";
import { ServerConfig } from "@grifando/env";
import { and, desc, eq, isNull } from "drizzle-orm";
import { Effect, Schema } from "effect";

import { NotFoundError } from "../academy/errors";
import { CurrentLearner } from "../learner-identity";

// How many waiting prompts the list carries: the newest English or mixed ones, then the newest
// of the rest; the counts cover them all.
const LISTED_ENGLISH = 100;
const LISTED_OTHERS = 50;

const isCaptureAgent = Schema.is(CaptureAgent);

const hashOf = (text: string) =>
  createHash("sha256").update(text, "utf-8").digest("hex");

// The earliest time a hook may give: no agent hook ran before 2000, and Postgres holds no time
// before 4713 BC, which a forged one could ask for.
const EARLIEST = Date.parse("2000-01-01T00:00:00.000Z");

// When the hook says the prompt was typed: its time when it reads as an instant between 2000 and
// now, which a prompt held while Grifando was not running carries; the arrival otherwise.
const writtenAtOf = (writtenAt: string | undefined, arrival: Date): Date => {
  const typed = writtenAt === undefined ? Number.NaN : Date.parse(writtenAt);
  return Number.isNaN(typed) || typed < EARLIEST || typed > arrival.getTime()
    ? arrival
    : new Date(typed);
};

/**
 * Keeps a prompt an agent's hook sent, when it is a typed prompt within a Writing Sample's cap,
 * not in Portuguese (#462), holding no credential (#469), and not yet held, nor set aside before.
 */
export const captureCapturedPrompt = Effect.fn("CapturedPrompts.capture")(
  function* (submission: CapturedPromptSubmission) {
    const text = typedPromptText(submission.text);
    const { limits } = yield* ServerConfig;
    if (
      text === undefined ||
      new TextEncoder().encode(text).byteLength > limits.sampleMaxBytes ||
      promptLanguage(text) === "pt" ||
      carriesCredential(text)
    ) {
      return { captured: false } satisfies CapturedPromptReceipt;
    }
    const database = yield* Database;
    const learner = yield* CurrentLearner;
    const kept = yield* database.run((client) =>
      client
        .insert(learners)
        .values({ id: learner.id })
        .onConflictDoNothing()
        .then(() =>
          client
            .insert(capturedPrompts)
            .values({
              agent: submission.agent,
              id: randomUUID(),
              learnerId: learner.id,
              text,
              textHash: hashOf(text),
              writtenAt: writtenAtOf(submission.writtenAt, new Date()),
            })
            .onConflictDoNothing()
            .returning({ id: capturedPrompts.id })
        )
    );
    return { captured: kept.length > 0 } satisfies CapturedPromptReceipt;
  }
);

const isEnglishLike = (prompt: CapturedPrompt) =>
  prompt.language === "en" || prompt.language === "mixed";

/**
 * The waiting prompts, newest first, English and mixed ones in front, and the Suggested Prompts
 * (docs/adr/0059).
 */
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
      suggested: suggestedPrompts(prompts),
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
