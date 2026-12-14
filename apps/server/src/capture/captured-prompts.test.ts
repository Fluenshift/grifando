import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { capturedPrompts, Database } from "@grifando/db";
import { CaptureConfig } from "@grifando/env";
import { eq } from "drizzle-orm";
import { Effect, Layer, Option } from "effect";
import { afterEach, describe, expect, it } from "vitest";

import { makeTemporaryDatabase } from "../test/database";
import { listCapturedPrompts, removeCapturedPrompt } from "./captured-prompts";

const directories: string[] = [];

afterEach(async () => {
  await Promise.all(
    directories
      .splice(0)
      .map((directory) => rm(directory, { force: true, recursive: true }))
  );
});

// One entry of Claude Code's ~/.claude/history.jsonl, typed at `timestamp` milliseconds.
const claudeCode = (display: string, timestamp: number) =>
  JSON.stringify({
    display,
    pastedContents: {},
    project: "/home/learner/project",
    sessionId: "session-1",
    timestamp,
  });

// One entry of Codex's ~/.codex/history.jsonl, typed at `ts` seconds.
const codex = (text: string, ts: number) =>
  JSON.stringify({ session_id: "session-1", text, ts });

const historyFile = async (lines: readonly string[]) => {
  const directory = await mkdtemp(path.join(tmpdir(), "grifando-history-"));
  directories.push(directory);
  const file = path.join(directory, "history.jsonl");
  await writeFile(file, `${lines.join("\n")}\n`);
  return file;
};

const histories = (named: {
  readonly antigravity?: string;
  readonly claudeCode?: string;
  readonly codex?: string;
}) =>
  Layer.succeed(
    CaptureConfig,
    CaptureConfig.of({
      antigravityHistory:
        named.antigravity === undefined
          ? Option.none()
          : Option.some(named.antigravity),
      claudeCodeHistory:
        named.claudeCode === undefined
          ? Option.none()
          : Option.some(named.claudeCode),
      codexHistory:
        named.codex === undefined ? Option.none() : Option.some(named.codex),
    })
  );

// Runs `effect` against a fresh local database and the histories named.
const withHistories = async (named: {
  readonly antigravity?: string;
  readonly claudeCode?: string;
  readonly codex?: string;
}) => {
  const database = await makeTemporaryDatabase();
  directories.push(database.directory);
  const layer = Layer.merge(database.layer, histories(named));
  return <A, E>(effect: Effect.Effect<A, E, Layer.Success<typeof layer>>) =>
    Effect.runPromise(effect.pipe(Effect.provide(layer)));
};

// The tag of the error an Effect fails with, or "succeeded".
const outcomeOf = <A, E extends { readonly _tag: string }, R>(
  effect: Effect.Effect<A, E, R>
) =>
  effect.pipe(
    Effect.match({
      onFailure: (error) => error._tag,
      onSuccess: () => "succeeded",
    })
  );

const CLAUDE_CODE_HISTORY = [
  claudeCode("Please fix the failing test and explain why.", 1000),
  claudeCode("Corrige o teste que está falhando por favor.", 3000),
  "{not json",
  claudeCode("Why does the build fail on CI?", 2000),
  claudeCode("/clear", 4000),
];

const summary = (
  prompts: readonly {
    readonly agent: string;
    readonly language: string;
    readonly text: string;
    readonly writtenAt: string;
  }[]
) =>
  prompts.map(({ agent, language, text, writtenAt }) => [
    agent,
    language,
    text,
    writtenAt,
  ]);

describe("Captured Prompts", () => {
  it("imports the typed prompts of the Claude Code history, English first, newest first", async () => {
    const run = await withHistories({
      claudeCode: await historyFile(CLAUDE_CODE_HISTORY),
    });

    const listed = await run(listCapturedPrompts());

    expect(summary(listed.prompts)).toStrictEqual([
      [
        "claude-code",
        "en",
        "Why does the build fail on CI?",
        new Date(2000).toISOString(),
      ],
      [
        "claude-code",
        "en",
        "Please fix the failing test and explain why.",
        new Date(1000).toISOString(),
      ],
      [
        "claude-code",
        "pt",
        "Corrige o teste que está falhando por favor.",
        new Date(3000).toISOString(),
      ],
    ]);
    expect(listed.counts).toStrictEqual({ en: 2, mixed: 0, pt: 1, unknown: 0 });
    expect(listed.agents).toStrictEqual([
      { agent: "claude-code", state: "ready" },
      { agent: "codex", state: "off" },
      { agent: "antigravity", state: "off" },
    ]);
  });

  it("imports a history once, however often the list is read", async () => {
    const run = await withHistories({
      claudeCode: await historyFile(CLAUDE_CODE_HISTORY),
    });

    await run(listCapturedPrompts());
    const again = await run(listCapturedPrompts());

    expect(again.prompts).toHaveLength(3);
  });

  it("imports Codex's history beside Claude Code's, keeping each agent's prompts", async () => {
    const run = await withHistories({
      claudeCode: await historyFile([
        claudeCode("Why does the build fail on CI?", 2000),
      ]),
      codex: await historyFile([
        codex("Why does the build fail on CI?", 5),
        codex("/model gpt-5", 6),
      ]),
    });

    const listed = await run(listCapturedPrompts());

    expect(summary(listed.prompts)).toStrictEqual([
      [
        "codex",
        "en",
        "Why does the build fail on CI?",
        new Date(5000).toISOString(),
      ],
      [
        "claude-code",
        "en",
        "Why does the build fail on CI?",
        new Date(2000).toISOString(),
      ],
    ]);
    expect(listed.agents).toStrictEqual([
      { agent: "claude-code", state: "ready" },
      { agent: "codex", state: "ready" },
      { agent: "antigravity", state: "off" },
    ]);
  });

  it("imports Antigravity CLI's history, which keeps Claude Code's shape", async () => {
    const run = await withHistories({
      antigravity: await historyFile([
        JSON.stringify({
          conversationId: "conversation-1",
          display: "Explain why the deploy step fails",
          timestamp: 7000,
          workspace: "/home/learner/project",
        }),
      ]),
    });

    const listed = await run(listCapturedPrompts());

    expect(summary(listed.prompts)).toStrictEqual([
      [
        "antigravity",
        "en",
        "Explain why the deploy step fails",
        new Date(7000).toISOString(),
      ],
    ]);
    expect(listed.agents).toStrictEqual([
      { agent: "claude-code", state: "off" },
      { agent: "codex", state: "off" },
      { agent: "antigravity", state: "ready" },
    ]);
  });

  it("keeps the newest time of a prompt typed twice", async () => {
    const run = await withHistories({
      claudeCode: await historyFile([
        claudeCode("Why does the build fail on CI?", 1000),
        claudeCode("Why does the build fail on CI?", 5000),
      ]),
    });

    const listed = await run(listCapturedPrompts());

    expect(summary(listed.prompts)).toStrictEqual([
      [
        "claude-code",
        "en",
        "Why does the build fail on CI?",
        new Date(5000).toISOString(),
      ],
    ]);
  });

  // Postgres refuses a NUL character in text; the import keeps the rest of the prompt (#456).
  it("goes on past a prompt with a character the database refuses", async () => {
    const run = await withHistories({
      claudeCode: await historyFile([
        claudeCode("Please fix\u0000 the failing test", 1000),
        claudeCode("Why does the build fail on CI?", 2000),
      ]),
    });

    const listed = await run(listCapturedPrompts());

    expect(listed.prompts.map(({ text }) => text)).toStrictEqual([
      "Why does the build fail on CI?",
      "Please fix the failing test",
    ]);
  });

  it("brings no prompt back once the Learner set it aside", async () => {
    const run = await withHistories({
      claudeCode: await historyFile(CLAUDE_CODE_HISTORY),
    });
    const before = await run(listCapturedPrompts());
    const [newest] = before.prompts;

    await run(removeCapturedPrompt(newest?.id ?? ""));
    const listed = await run(listCapturedPrompts());

    expect(listed.prompts.map(({ text }) => text)).toStrictEqual([
      "Please fix the failing test and explain why.",
      "Corrige o teste que está falhando por favor.",
    ]);
    expect(listed.counts).toStrictEqual({ en: 1, mixed: 0, pt: 1, unknown: 0 });
  });

  it("erases the text of a prompt set aside and keeps its hash", async () => {
    const run = await withHistories({
      claudeCode: await historyFile(CLAUDE_CODE_HISTORY),
    });
    const before = await run(listCapturedPrompts());
    const [newest] = before.prompts;
    const id = newest?.id ?? "";

    await run(removeCapturedPrompt(id));
    const rows = await run(
      Effect.gen(function* () {
        const database = yield* Database;
        return yield* database.run((client) =>
          client
            .select({
              removed: capturedPrompts.removedAt,
              text: capturedPrompts.text,
              textHash: capturedPrompts.textHash,
            })
            .from(capturedPrompts)
            .where(eq(capturedPrompts.id, id))
        );
      })
    );

    expect(
      rows.map(({ removed, text, textHash }) => [
        removed !== null,
        text,
        textHash.length,
      ])
    ).toStrictEqual([[true, null, 64]]);
  });

  it("refuses to set aside a prompt that is not waiting", async () => {
    const run = await withHistories({
      claudeCode: await historyFile(CLAUDE_CODE_HISTORY),
    });
    const before = await run(listCapturedPrompts());
    const [newest] = before.prompts;
    const id = newest?.id ?? "";
    await run(removeCapturedPrompt(id));

    const outcomes = await Promise.all([
      run(outcomeOf(removeCapturedPrompt(id))),
      run(outcomeOf(removeCapturedPrompt("no-such-prompt"))),
    ]);

    expect(outcomes).toStrictEqual(["NotFoundError", "NotFoundError"]);
  });

  it("says a history is unreadable when its file cannot be read, and lists the rest", async () => {
    const run = await withHistories({
      claudeCode: "/no/such/directory/history.jsonl",
      codex: await historyFile([codex("Explain why the build fails", 5)]),
    });

    const listed = await run(listCapturedPrompts());

    expect(listed.agents).toStrictEqual([
      { agent: "claude-code", state: "unreadable" },
      { agent: "codex", state: "ready" },
      { agent: "antigravity", state: "off" },
    ]);
    expect(listed.prompts.map(({ text }) => text)).toStrictEqual([
      "Explain why the build fails",
    ]);
  });

  it("lists the newest 100 English or mixed prompts and the newest 50 others, and counts them all", async () => {
    const english = Array.from({ length: 101 }, (_, index) =>
      claudeCode(
        `Please fix test number ${index} and explain why.`,
        10_000 + index
      )
    );
    const portuguese = Array.from({ length: 51 }, (_, index) =>
      claudeCode(
        `Corrige o teste número ${index} que está falhando.`,
        20_000 + index
      )
    );
    const run = await withHistories({
      claudeCode: await historyFile([...english, ...portuguese]),
    });

    const listed = await run(listCapturedPrompts());
    const languages = listed.prompts.map(({ language }) => language);

    expect(listed.counts).toStrictEqual({
      en: 101,
      mixed: 0,
      pt: 51,
      unknown: 0,
    });
    expect([
      languages.filter((language) => language === "en").length,
      languages.filter((language) => language === "pt").length,
    ]).toStrictEqual([100, 50]);
    expect(listed.prompts[0]?.text).toBe(
      "Please fix test number 100 and explain why."
    );
  });
});
