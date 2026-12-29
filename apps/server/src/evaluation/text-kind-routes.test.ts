// Text Kinds on the routes (docs/specs/2026-11-23-text-kinds.md): the Writing Desk stores the Text
// Kind a request declares, other when it declares none, and refuses any other value; practice is
// always other; and the Judge receives the declared kind from Rubric Version 2-provisional on
// (docs/adr/0052).
// The routes run on the production services over a fresh PGlite database, with a fake Judge that
// records what it receives and a fake Trainer for practice writing.
import { rm } from "node:fs/promises";

import type { TextKind } from "@grifando/contract";
import type { AssessmentSpan } from "@grifando/core/model-assessment";
import { TrainerConfig } from "@grifando/env";
import { ConfigProvider, Effect, Layer, ManagedRuntime, Option } from "effect";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { TrainerClient } from "../academy/trainer/trainer-client";
import type { TrainerMethods } from "../academy/trainer/trainer-model";
import { createApp } from "../app";
import { getEvaluation, listEvaluations } from "../history/learning-history";
import { LearnerIdentity } from "../learner-identity";
import { practiceWritingFor } from "../practice/practice-writing";
import { evaluateWorkFor } from "../practice/work-enrichment";
import { makeTemporaryDatabase } from "../test/database";
import { EvaluationModel } from "./evaluation-model";

const KEY_HEADERS = { "x-ai-key": "test-key", "x-ai-provider": "anthropic" };
const WORK_TEXT = "Yesterday I goed to the office.";

// What the Judge received, one entry per call.
let judged: (readonly [
  string,
  readonly AssessmentSpan[] | undefined,
  TextKind | undefined,
])[];

// The Judge makes one Finding of tense, on "goed".
const judgeModel = EvaluationModel.fake(
  (writingSample, protectedSpans, textKind) => {
    judged.push([writingSample, protectedSpans, textKind]);
    const byteStart = new TextEncoder().encode(
      writingSample.slice(0, writingSample.indexOf("goed"))
    ).length;
    return Effect.succeed({
      assessment: {
        findings: [
          {
            byteEnd: byteStart + 4,
            byteStart,
            category: "Verb form/tense",
            correction: "went",
            explanation: "'Go' has an irregular past: 'went'.",
            originalText: "goed",
            severity: "Moderate",
          },
        ],
        nonEnglishSpans: [],
        suggestions: [],
        summary: "One verb form mistake.",
      },
      inputTokens: 10,
      latencyMilliseconds: 5,
      model: "judge-model",
      outputTokens: 20,
      provider: "test",
    });
  }
);

// The Trainer that practice writing folds its Findings with.
const trainer: TrainerMethods = {
  continueInterview: () => Effect.die(new Error("not in these tests")),
  enrichFindings: () =>
    Effect.succeed({
      findings: [
        {
          category: "VERB_TENSE",
          example: "I went home early.",
          l1Transfer: true,
          patternKey: "past-tense-go",
        },
      ],
      model: "test-model",
      naturalVersion: "I went back home.",
      naturalnessNotes: [],
    }),
  explainAttempt: () => Effect.die(new Error("not in these tests")),
  generateExercises: () => Effect.die(new Error("not in these tests")),
  writeArticleExercises: () => Effect.die(new Error("not in these tests")),
};

const trainerClient = Layer.succeed(
  TrainerClient,
  TrainerClient.of({
    testKey: () => Effect.succeed("works"),
    trainerFor: () => trainer,
  })
);

// No key in the configuration: only the request's headers carry one.
const noConfiguredKey = TrainerConfig.layer.pipe(
  Layer.provide(ConfigProvider.layer(ConfigProvider.fromEnvRecord({})))
);

const runtimeFor = (
  temporary: Awaited<ReturnType<typeof makeTemporaryDatabase>>
) =>
  ManagedRuntime.make(
    Layer.mergeAll(
      temporary.layer,
      judgeModel,
      LearnerIdentity.local,
      trainerClient,
      noConfiguredKey
    )
  );

let database: Awaited<ReturnType<typeof makeTemporaryDatabase>>;
let runtime: ReturnType<typeof runtimeFor>;

beforeEach(async () => {
  judged = [];
  database = await makeTemporaryDatabase();
  runtime = runtimeFor(database);
});

afterEach(async () => {
  await runtime.dispose();
  await rm(database.directory, { force: true, recursive: true });
});

const app = () =>
  createApp({
    evaluateWriting: (writingSample, headers, textKind) =>
      evaluateWorkFor(headers, writingSample, textKind),
    getEvaluation: (id) => getEvaluation(id),
    limits: {
      bodyMaxBytes: 256 * 1024,
      codeMaxCharacters: Option.none(),
      sampleMaxBytes: 32 * 1024,
      sampleMaxCharacters: Option.none(),
    },
    listEvaluations: () => listEvaluations(),
    profile: "local",
    runtime,
    serveWeb: false,
    webDistPath: "unused",
    writePractice: practiceWritingFor,
  });

interface Answer {
  readonly body: {
    readonly code?: string;
    readonly evaluation?: {
      readonly id: string;
      readonly rubricVersion: string;
      readonly textKind: string;
    };
  };
  readonly status: number;
}

const send = async (
  method: string,
  path: string,
  body: Record<string, unknown>,
  headers: Record<string, string> = {}
): Promise<Answer> => {
  const response = await app().request(
    new Request(`http://localhost${path}`, {
      body: JSON.stringify(body),
      headers: { "content-type": "application/json", ...headers },
      method,
    })
  );
  return {
    body: (await response.json().catch(() => ({}))) as Answer["body"],
    status: response.status,
  };
};

// A Writing Desk submission.
const submit = (body: Record<string, unknown>) =>
  send("POST", "/api/evaluations", body);

const stored = async (evaluationId: string) => {
  const response = await app().request(
    new Request(`http://localhost/api/evaluations/${evaluationId}`)
  );
  return (await response.json()) as { readonly textKind: string };
};

const history = async () => {
  const response = await app().request(
    new Request("http://localhost/api/evaluations")
  );
  return (await response.json()) as readonly {
    readonly id: string;
    readonly textKind: string;
  }[];
};

describe("Text Kinds on the Writing Desk", () => {
  it("stores and answers the Text Kind a request declares (TK-01)", async () => {
    const created = await submit({
      textKind: "pull-request",
      writingSample: WORK_TEXT,
    });

    expect(created.status).toBe(201);
    expect(created.body.evaluation?.textKind).toBe("pull-request");
    expect(await stored(created.body.evaluation?.id ?? "")).toMatchObject({
      textKind: "pull-request",
    });
  });

  it("stores a request that declares no Text Kind as other (TK-01)", async () => {
    const created = await submit({ writingSample: WORK_TEXT });

    expect(created.status).toBe(201);
    expect(created.body.evaluation?.textKind).toBe("other");
    expect(await history()).toMatchObject([{ textKind: "other" }]);
  });

  it("refuses any other Text Kind with 400 before the Judge runs, and stores nothing (TK-02)", async () => {
    const refused = await Promise.all(
      ["issue-comment", "Pull request", 42, null].map((textKind) =>
        submit({ textKind, writingSample: WORK_TEXT })
      )
    );

    expect(refused).toStrictEqual(
      Array.from({ length: 4 }, () => ({
        body: {
          code: "invalid-request",
          error: "Request could not be completed",
        },
        status: 400,
      }))
    );
    expect(judged).toStrictEqual([]);
    expect(await history()).toStrictEqual([]);
  });

  it("retains each Evaluation's Text Kind, which no route changes (TK-03)", async () => {
    const first = await submit({
      textKind: "pull-request",
      writingSample: WORK_TEXT,
    });
    await submit({ textKind: "issue", writingSample: WORK_TEXT });
    const id = first.body.evaluation?.id ?? "";
    const changes = await Promise.all(
      ["PATCH", "PUT"].map((method) =>
        send(method, `/api/evaluations/${id}`, { textKind: "prompt" })
      )
    );

    expect(changes.map(({ status }) => status)).toStrictEqual([404, 404]);
    expect(await history()).toMatchObject([
      { textKind: "issue" },
      { id, textKind: "pull-request" },
    ]);
    expect(await stored(id)).toMatchObject({ textKind: "pull-request" });
  });

  it("hands the Judge the Text Kind the request declares, under Rubric Version 2-provisional (TK-10)", async () => {
    const created = await submit({
      textKind: "pull-request",
      writingSample: WORK_TEXT,
    });

    expect(judged).toStrictEqual([[WORK_TEXT, [], "pull-request"]]);
    expect(created.body.evaluation?.rubricVersion).toBe("2-provisional");
  });
});

describe("Text Kinds in practice writing", () => {
  it("stores practice writing as other, whatever its body declares (TK-09)", async () => {
    const practiced = await send(
      "POST",
      "/api/practice-writing",
      { textKind: "pull-request", writingSample: "I goed home early." },
      KEY_HEADERS
    );

    expect(practiced.status).toBe(201);
    expect(judged).toStrictEqual([["I goed home early.", [], "other"]]);
    expect(practiced.body.evaluation?.textKind).toBe("other");
    expect(await stored(practiced.body.evaluation?.id ?? "")).toMatchObject({
      textKind: "other",
    });
  });
});
