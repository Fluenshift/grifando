// Captured Prompts (docs/adr/0056): the local profile imports the prompts the Learner typed into
// a coding agent from the agent's own history, keeps them until the Learner evaluates them or sets
// them aside, and never sends one to a model on its own. A history is read whenever the list is,
// and only the prompts its rows do not hold yet are written; a prompt taken off the list keeps its
// hash, so the next read does not bring it back. Neither a history's text nor a failure to read it
// is logged.
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { CAPTURE_AGENTS, CaptureAgent } from "@grifando/contract";
import type {
  CaptureAgentState,
  CapturedPrompt,
  CapturedPrompts,
} from "@grifando/contract";
import { typedPromptOf } from "@grifando/core/agent-history";
import type { TypedPrompt } from "@grifando/core/agent-history";
import { promptLanguage } from "@grifando/core/prompt-language";
import { capturedPrompts, Database, learners } from "@grifando/db";
import { CaptureConfig } from "@grifando/env";
import { and, desc, eq, isNull } from "drizzle-orm";
import { Effect, Option, pipe, Schema } from "effect";

import { NotFoundError } from "../academy/errors";
import { CurrentLearner } from "../learner-identity";

// How many waiting prompts the list carries: the newest English or mixed ones, then the newest
// of the rest; the counts cover them all.
const LISTED_ENGLISH = 100;
const LISTED_OTHERS = 50;
// Rows per insert, well under the parameters one statement may carry.
const INSERT_CHUNK = 500;

const isCaptureAgent = Schema.is(CaptureAgent);

const hashOf = (text: string) =>
  createHash("sha256").update(text, "utf-8").digest("hex");

// The typed prompts of a history file, once each at its newest time, or nothing when the file
// cannot be read.
const readHistory = Effect.fn("CapturedPrompts.readHistory")(
  (agent: CaptureAgent, file: string) =>
    Effect.tryPromise({
      catch: () => "unreadable" as const,
      try: () => readFile(file, "utf-8"),
    }).pipe(
      Effect.match({
        onFailure: () => Option.none<ReadonlyMap<string, TypedPrompt>>(),
        onSuccess: (content) => {
          const prompts = new Map<string, TypedPrompt>();
          for (const line of content.split("\n")) {
            const prompt = typedPromptOf(agent, line);
            const textHash = prompt === undefined ? "" : hashOf(prompt.text);
            const held = prompts.get(textHash);
            if (
              prompt !== undefined &&
              (held === undefined || held.writtenAt < prompt.writtenAt)
            ) {
              prompts.set(textHash, prompt);
            }
          }
          return Option.some<ReadonlyMap<string, TypedPrompt>>(prompts);
        },
      })
    )
);

const chunksOf = <A>(items: readonly A[], size: number): A[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size)
  );

// Writes the prompts of one agent's history that the Learner's rows do not hold yet.
const importHistory = Effect.fn("CapturedPrompts.importHistory")(function* (
  agent: CaptureAgent,
  file: Option.Option<string>
) {
  if (Option.isNone(file)) {
    return { agent, state: "off" } satisfies CaptureAgentState;
  }
  const prompts = yield* readHistory(agent, file.value);
  if (Option.isNone(prompts)) {
    return { agent, state: "unreadable" } satisfies CaptureAgentState;
  }
  const database = yield* Database;
  const learner = yield* CurrentLearner;
  const held = yield* database.run((client) =>
    client
      .select({ textHash: capturedPrompts.textHash })
      .from(capturedPrompts)
      .where(
        and(
          eq(capturedPrompts.learnerId, learner.id),
          eq(capturedPrompts.agent, agent)
        )
      )
  );
  const known = new Set(held.map(({ textHash }) => textHash));
  const rows = [...prompts.value]
    .filter(([textHash]) => !known.has(textHash))
    .map(([textHash, prompt]) => ({
      agent,
      id: randomUUID(),
      learnerId: learner.id,
      text: prompt.text,
      textHash,
      writtenAt: prompt.writtenAt,
    }));
  if (rows.length > 0) {
    // Every row of Learner data references its Learner, whose deletion cascades to it.
    yield* database.run((client) =>
      client.insert(learners).values({ id: learner.id }).onConflictDoNothing()
    );
  }
  yield* pipe(
    chunksOf(rows, INSERT_CHUNK),
    Effect.forEach((chunk) =>
      database.run((client) =>
        client.insert(capturedPrompts).values(chunk).onConflictDoNothing()
      )
    )
  );
  return { agent, state: "ready" } satisfies CaptureAgentState;
});

const isEnglishLike = (prompt: CapturedPrompt) =>
  prompt.language === "en" || prompt.language === "mixed";

/** Imports what the named histories hold since the last read, then lists the waiting prompts. */
export const listCapturedPrompts = Effect.fn("CapturedPrompts.list")(
  function* () {
    const config = yield* CaptureConfig;
    const files: Readonly<Record<CaptureAgent, Option.Option<string>>> = {
      antigravity: config.antigravityHistory,
      "claude-code": config.claudeCodeHistory,
      codex: config.codexHistory,
    };
    const agents = yield* pipe(
      CAPTURE_AGENTS,
      Effect.forEach((agent) => importHistory(agent, files[agent]))
    );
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
      agents,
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
