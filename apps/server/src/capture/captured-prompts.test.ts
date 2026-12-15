import { rm } from "node:fs/promises";

import type { CapturedPromptSubmission } from "@grifando/contract";
import { capturedPrompts, Database } from "@grifando/db";
import { eq } from "drizzle-orm";
import { Effect, pipe } from "effect";
import type { Layer } from "effect";
import { afterEach, describe, expect, it } from "vitest";

import { makeTemporaryDatabase } from "../test/database";
import {
  captureCapturedPrompt,
  listCapturedPrompts,
  removeCapturedPrompt,
} from "./captured-prompts";

const directories: string[] = [];

afterEach(async () => {
  await Promise.all(
    directories
      .splice(0)
      .map((directory) => rm(directory, { force: true, recursive: true }))
  );
});

// Runs Effects against a fresh local database.
const withDatabase = async () => {
  const database = await makeTemporaryDatabase();
  directories.push(database.directory);
  const { layer } = database;
  return <A, E>(effect: Effect.Effect<A, E, Layer.Success<typeof layer>>) =>
    Effect.runPromise(effect.pipe(Effect.provide(layer)));
};

const typed = (
  text: string,
  writtenAt?: string,
  agent: CapturedPromptSubmission["agent"] = "claude-code"
): CapturedPromptSubmission =>
  writtenAt === undefined ? { agent, text } : { agent, text, writtenAt };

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

const T1 = "2026-12-14T10:00:00.000Z";
const T2 = "2026-12-14T11:00:00.000Z";
const T3 = "2026-12-14T12:00:00.000Z";

// `seconds` after T1, as an ISO instant.
const secondsAfterT1 = (seconds: number) =>
  new Date(Date.parse(T1) + seconds * 1000).toISOString();

describe("Captured Prompts", () => {
  it("keeps the prompts a hook sends, English first, newest first", async () => {
    const run = await withDatabase();

    const receipts = await run(
      Effect.all([
        captureCapturedPrompt(
          typed("Please fix the failing test and explain why.", T1)
        ),
        captureCapturedPrompt(typed("Refactor src/app.ts handler now", T3)),
        captureCapturedPrompt(
          typed("Why does the build fail on CI?", T2, "codex")
        ),
      ])
    );
    const listed = await run(listCapturedPrompts());

    expect(receipts).toStrictEqual([
      { captured: true },
      { captured: true },
      { captured: true },
    ]);
    expect(summary(listed.prompts)).toStrictEqual([
      ["codex", "en", "Why does the build fail on CI?", T2],
      ["claude-code", "en", "Please fix the failing test and explain why.", T1],
      ["claude-code", "unknown", "Refactor src/app.ts handler now", T3],
    ]);
    expect(listed.counts).toStrictEqual({ en: 2, mixed: 0, pt: 0, unknown: 1 });
  });

  // Jhefferson types more Portuguese than English; Grifando sets it aside by itself (#462).
  it("keeps no Portuguese prompt, and still keeps a mixed one", async () => {
    const run = await withDatabase();

    const receipts = await run(
      Effect.all([
        captureCapturedPrompt(
          typed("Corrige o teste que está falhando por favor.", T1)
        ),
        captureCapturedPrompt(
          typed("rode o build e see if the tests pass", T2)
        ),
      ])
    );
    const listed = await run(listCapturedPrompts());

    expect(receipts).toStrictEqual([{ captured: false }, { captured: true }]);
    expect(summary(listed.prompts)).toStrictEqual([
      ["claude-code", "mixed", "rode o build e see if the tests pass", T2],
    ]);
  });

  // docs/product/DATA-POLICY.md stores no credential (#469); the key is built at run time, so
  // that gitleaks (G7) finds no key-shaped literal here.
  it("keeps no prompt that carries a credential, and still keeps one with a checksum", async () => {
    const run = await withDatabase();
    const checksumPrompt = `Verify the download against ${"9f".repeat(32)} please`;

    const receipts = await run(
      Effect.all([
        captureCapturedPrompt(
          typed(`sk-or-v1-${"0a".repeat(32)} try this key`, T1)
        ),
        captureCapturedPrompt(typed(checksumPrompt, T2)),
      ])
    );
    const listed = await run(listCapturedPrompts());

    expect(receipts).toStrictEqual([{ captured: false }, { captured: true }]);
    expect(listed.prompts.map(({ text }) => text)).toStrictEqual([
      checksumPrompt,
    ]);
  });

  // ADR 0059: Coletados suggests the English prompts with the most words outside Protected
  // Technical Content.
  it("suggests the three English prompts with the most words outside Protected Technical Content, and the next once one leaves", async () => {
    const run = await withDatabase();
    const texts = [
      "Please fix the failing test and tell me which assertion broke first.",
      "Please explain why the build fails on CI and what the logs say about it.",
      "Can you review this change and tell me if the naming is clear?",
      [
        "Why does this fail? It should return the value:",
        "```ts",
        "export const computeTheTotalAmountForEveryCustomerOrder = (orders) => orders.reduce((total, order) => total + order.amount, 0);",
        "```",
      ].join("\n"),
      "rode o build e depois see if the tests pass and tell me what broke in the pipeline today",
    ];
    await run(
      pipe(
        texts,
        Effect.forEach((text, index) =>
          captureCapturedPrompt(typed(text, secondsAfterT1(index)))
        )
      )
    );

    const before = await run(listCapturedPrompts());
    const [top] = before.suggested;
    await run(removeCapturedPrompt(top?.id ?? ""));
    const after = await run(listCapturedPrompts());

    expect(before.suggested.map(({ text }) => text)).toStrictEqual([
      texts[1],
      texts[2],
      texts[0],
    ]);
    expect(after.suggested.map(({ text }) => text)).toStrictEqual([
      texts[2],
      texts[0],
      texts[3],
    ]);
  });

  it("keeps nothing of a command or a few words", async () => {
    const run = await withDatabase();

    const receipts = await run(
      Effect.all([
        captureCapturedPrompt(typed("/clear", T1)),
        captureCapturedPrompt(typed("ok go", T1)),
      ])
    );
    const listed = await run(listCapturedPrompts());

    expect(receipts).toStrictEqual([{ captured: false }, { captured: false }]);
    expect(listed.prompts).toStrictEqual([]);
  });

  // ADR 0057, decision 2: once per text, whichever agent sends it (#467).
  it("keeps a text once, whichever agent sends it", async () => {
    const run = await withDatabase();

    const receipts = await run(
      Effect.all([
        captureCapturedPrompt(typed("Why does the build fail on CI?", T1)),
        captureCapturedPrompt(
          typed("Why does the build fail on CI?", T2, "codex")
        ),
      ])
    );
    const listed = await run(listCapturedPrompts());

    expect(receipts).toStrictEqual([{ captured: true }, { captured: false }]);
    expect(listed.prompts).toHaveLength(1);
  });

  it("dates a prompt by its arrival when the hook's time is before 2000 or beyond what a date holds", async () => {
    const run = await withDatabase();
    const before = Date.now();

    await run(
      Effect.all([
        captureCapturedPrompt(
          typed(
            "Please fix the failing test now.",
            "-010000-01-01T00:00:00.000Z"
          )
        ),
        captureCapturedPrompt(
          typed("Why does the build fail on CI?", "0001-01-01T00:00:00.000Z")
        ),
      ])
    );
    const listed = await run(listCapturedPrompts());

    expect(
      listed.prompts.every(({ writtenAt }) => Date.parse(writtenAt) >= before)
    ).toBe(true);
  });

  it("keeps a prompt once, however often it is sent", async () => {
    const run = await withDatabase();

    const receipts = await run(
      Effect.all([
        captureCapturedPrompt(typed("Why does the build fail on CI?", T1)),
        captureCapturedPrompt(typed("Why does the build fail on CI?", T2)),
      ])
    );
    const listed = await run(listCapturedPrompts());

    expect(receipts).toStrictEqual([{ captured: true }, { captured: false }]);
    expect(listed.prompts).toHaveLength(1);
  });

  // The hook stamps the time a prompt was typed; when it held the prompt while Grifando was not
  // running, that time comes later with it (docs/adr/0057).
  it("dates a prompt by the hook's time, or by its arrival when that time is missing, impossible or ahead", async () => {
    const run = await withDatabase();
    const before = Date.now();

    await run(
      Effect.all([
        captureCapturedPrompt(typed("Please fix the failing test now.", T1)),
        captureCapturedPrompt(typed("Why does the build fail on CI?")),
        captureCapturedPrompt(
          typed("Explain why the deploy step fails.", "soon")
        ),
        captureCapturedPrompt(
          typed("What is the cost of this query?", "2999-01-01T00:00:00.000Z")
        ),
      ])
    );
    const listed = await run(listCapturedPrompts());
    const dated = new Map(
      listed.prompts.map(({ text, writtenAt }) => [text, Date.parse(writtenAt)])
    );

    expect(dated.get("Please fix the failing test now.")).toBe(Date.parse(T1));
    expect(
      [
        "Why does the build fail on CI?",
        "Explain why the deploy step fails.",
        "What is the cost of this query?",
      ].every((text) => {
        const at = dated.get(text) ?? 0;
        return at >= before && at <= Date.now();
      })
    ).toBe(true);
  });

  it("keeps nothing of a prompt beyond a Writing Sample's cap", async () => {
    const run = await withDatabase();

    const receipt = await run(
      captureCapturedPrompt(typed(`Please read this ${"a".repeat(33_000)}`, T1))
    );

    expect(receipt).toStrictEqual({ captured: false });
  });

  it("brings no prompt back once the Learner set it aside, even sent again", async () => {
    const run = await withDatabase();
    await run(
      captureCapturedPrompt(typed("Why does the build fail on CI?", T1))
    );
    const before = await run(listCapturedPrompts());
    const [prompt] = before.prompts;

    await run(removeCapturedPrompt(prompt?.id ?? ""));
    const again = await run(
      captureCapturedPrompt(typed("Why does the build fail on CI?", T2))
    );
    const listed = await run(listCapturedPrompts());

    expect(again).toStrictEqual({ captured: false });
    expect(listed.prompts).toStrictEqual([]);
  });

  it("erases the text of a prompt set aside and keeps its hash", async () => {
    const run = await withDatabase();
    await run(
      captureCapturedPrompt(typed("Why does the build fail on CI?", T1))
    );
    const before = await run(listCapturedPrompts());
    const id = before.prompts[0]?.id ?? "";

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
    const run = await withDatabase();
    await run(
      captureCapturedPrompt(typed("Why does the build fail on CI?", T1))
    );
    const before = await run(listCapturedPrompts());
    const id = before.prompts[0]?.id ?? "";
    await run(removeCapturedPrompt(id));

    const outcomes = await Promise.all([
      run(outcomeOf(removeCapturedPrompt(id))),
      run(outcomeOf(removeCapturedPrompt("no-such-prompt"))),
    ]);

    expect(outcomes).toStrictEqual(["NotFoundError", "NotFoundError"]);
  });

  it("lists the newest 100 English or mixed prompts and the newest 50 others, and counts them all", async () => {
    const run = await withDatabase();

    await run(
      Effect.all([
        ...Array.from({ length: 101 }, (_, index) =>
          captureCapturedPrompt(
            typed(
              `Please fix test number ${index} and explain why.`,
              secondsAfterT1(index)
            )
          )
        ),
        ...Array.from({ length: 51 }, (_, index) =>
          captureCapturedPrompt(
            typed(
              `Refactor src/app${index}.ts handler now`,
              secondsAfterT1(200 + index)
            )
          )
        ),
      ])
    );
    const listed = await run(listCapturedPrompts());
    const languages = listed.prompts.map(({ language }) => language);

    expect(listed.counts).toStrictEqual({
      en: 101,
      mixed: 0,
      pt: 0,
      unknown: 51,
    });
    expect([
      languages.filter((language) => language === "en").length,
      languages.filter((language) => language === "unknown").length,
    ]).toStrictEqual([100, 50]);
    expect(listed.prompts[0]?.text).toBe(
      "Please fix test number 100 and explain why."
    );
  });
});
