// POST /api/articles/open on a fresh PGlite database (RD-07, RD-08, RD-09, RD-16). A fake Trainer
// writes the Exercises, and a test header names the Learner.
import { rm } from "node:fs/promises";

import { AIResponseValidationError } from "@grifando/contract";
import type { Article, LearnerId, OpenedArticle } from "@grifando/contract";
import { DatabaseError, mistakePatterns, Database } from "@grifando/db";
import { TrainerConfig } from "@grifando/env";
import type { ServerConfig } from "@grifando/env";
import { ConfigProvider, Effect, Layer, ManagedRuntime, Option } from "effect";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { submitAttempt } from "../academy/exercise-service";
import { TrainerClient } from "../academy/trainer/trainer-client";
import type { TrainerCredentials } from "../academy/trainer/trainer-client";
import type { TrainerMethods } from "../academy/trainer/trainer-model";
import { createApp } from "../app";
import type { AppBoundaries } from "../app";
import { LearnerIdentity } from "../learner-identity";
import { ensureLearner } from "../session/ensure-learner";
import { makeTemporaryDatabase } from "../test/database";
import { findArticle, upsertArticle } from "./article-repository";
import { openArticleFor } from "./open-article";

const learnerFromHeader = Layer.succeed(
  LearnerIdentity,
  LearnerIdentity.of({
    identify: (request) =>
      Effect.succeed(
        (request.headers.get("x-test-learner") ?? "visitor-1") as LearnerId
      ),
  })
);

const written: TrainerMethods["writeArticleExercises"] = () =>
  Effect.succeed({
    density: { Preposition: 7 },
    exercises: [
      {
        acceptableAnswers: ["on"],
        explanation: "Depend pede on.",
        instruction: "Fill the blank.",
        template: "It depends ______ the cache.",
        type: "FILL_BLANK",
      },
    ],
    model: "test-model",
  });

const notHere = () => Effect.die(new Error("not in these tests"));

const writeArticleExercises =
  vi.fn<TrainerMethods["writeArticleExercises"]>(written);
const trainerFor = vi.fn((_credentials: TrainerCredentials) => ({
  continueInterview: notHere,
  enrichFindings: notHere,
  explainAttempt: notHere,
  generateExercises: notHere,
  writeArticleExercises,
}));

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
      learnerFromHeader,
      noConfiguredKey,
      Layer.succeed(
        TrainerClient,
        TrainerClient.of({
          testKey: () => Effect.succeed("works"),
          trainerFor,
        })
      )
    )
  );

const ARTICLE: Article = {
  author: "Wikipedia contributors",
  excerpt: "A database index speeds up queries.",
  id: "wikipedia:Database_index",
  licence: {
    name: "CC BY-SA 4.0",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  source: "wikipedia",
  tags: ["DATABASES"],
  title: "Database index",
  url: "https://en.wikipedia.org/wiki/Database_index",
};

let database: Awaited<ReturnType<typeof makeTemporaryDatabase>>;
let runtime: ReturnType<typeof runtimeFor>;

beforeEach(async () => {
  vi.clearAllMocks();
  writeArticleExercises.mockImplementation(written);
  database = await makeTemporaryDatabase();
  runtime = runtimeFor(database);
  await runtime.runPromise(upsertArticle(ARTICLE));
});

afterEach(async () => {
  await runtime.dispose();
  await rm(database.directory, { force: true, recursive: true });
});

type Services = Database | ServerConfig | TrainerClient | TrainerConfig;

const post = (
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
  boundaries: AppBoundaries<Services> = {}
) =>
  createApp<Services>({
    ensureLearner,
    limits: {
      bodyMaxBytes: 256 * 1024,
      codeMaxCharacters: Option.none(),
      sampleMaxBytes: 32 * 1024,
      sampleMaxCharacters: Option.none(),
    },
    openArticle: openArticleFor,
    profile: "local",
    runtime,
    serveWeb: false,
    submitAttempt,
    webDistPath: "unused",
    ...boundaries,
  }).request(
    new Request(`http://localhost${path}`, {
      body: JSON.stringify(body),
      headers: { "content-type": "application/json", ...headers },
      method: "POST",
    })
  );

const KEY = { "x-ai-key": "sk-secret-123", "x-ai-provider": "anthropic" };

const open = (headers: Record<string, string> = KEY, articleId = ARTICLE.id) =>
  post("/api/articles/open", { articleId }, headers);

const opened = async (headers?: Record<string, string>) => {
  const response = await open(headers);
  expect(response.status).toBe(200);
  return (await response.json()) as OpenedArticle;
};

const firstExercise = async (headers?: Record<string, string>) => {
  const { exercises } = await opened(headers);
  return exercises[0];
};

const statusOf = async (response: Response | Promise<Response>) => {
  const { status } = await response;
  return status;
};

const storedExercises = async () => {
  const stored = await runtime.runPromise(findArticle(ARTICLE.id));
  return stored?.exercises;
};

describe("POST /api/articles/open", () => {
  it("writes the Exercises on the request's key, and shows neither answer nor explanation", async () => {
    const answer = await opened();

    expect(answer).toEqual({
      article: ARTICLE,
      exercises: [
        {
          id: expect.any(String),
          pattern: null,
          prompt: {
            instruction: "Fill the blank.",
            template: "It depends ______ the cache.",
            type: "FILL_BLANK",
          },
          type: "FILL_BLANK",
        },
      ],
    });
    expect(trainerFor).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "anthropic" })
    );
    expect(writeArticleExercises.mock.calls).toEqual([
      [{ excerpt: ARTICLE.excerpt, title: ARTICLE.title }],
    ]);
    const stored = await storedExercises();
    expect(stored?.density).toEqual({ Preposition: 7 });
  });

  it("asks no Trainer and no key once they are written, for any Learner", async () => {
    const first = await firstExercise();
    const again = await firstExercise({});
    const other = await firstExercise({ "x-test-learner": "visitor-2" });

    expect(writeArticleExercises).toHaveBeenCalledTimes(1);
    expect(again?.id).toBe(first?.id);
    expect(other?.id).not.toBe(first?.id);
    expect(other?.prompt).toEqual(first?.prompt);
  });

  it("pays the Trainer once when two Learners open a new Article together", async () => {
    const both = await Promise.all([
      firstExercise(),
      firstExercise({ ...KEY, "x-test-learner": "visitor-2" }),
    ]);

    expect(both.every((exercise) => exercise !== undefined)).toBe(true);
    expect(writeArticleExercises).toHaveBeenCalledTimes(1);
  });

  it("says it failed, not that there is nothing, when the excerpt changes while the Trainer writes", async () => {
    writeArticleExercises.mockImplementation((request) =>
      Effect.promise(() =>
        runtime.runPromise(
          upsertArticle({ ...ARTICLE, excerpt: "Another excerpt." })
        )
      ).pipe(Effect.andThen(written(request)))
    );

    expect(await statusOf(open())).toBe(500);
  });

  it("asks for a key when the Exercises are not written yet", async () => {
    const response = await open({});

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: "AI_KEY_REQUIRED" });
  });

  it("stores nothing when the Trainer's answer is refused", async () => {
    writeArticleExercises.mockReturnValue(
      Effect.fail(new AIResponseValidationError({ issues: [], message: "no" }))
    );

    expect(await statusOf(open())).toBe(500);
    expect(await storedExercises()).toBeNull();
  });

  it("answers 404 for an Article nobody stored, and 400 without an id", async () => {
    expect(await statusOf(open(KEY, "wikipedia:None"))).toBe(404);
    expect(await statusOf(post("/api/articles/open", {}, KEY))).toBe(400);
  });

  it("answers 500 without a cause when the database fails", async () => {
    const response = await post(
      "/api/articles/open",
      { articleId: ARTICLE.id },
      KEY,
      {
        openArticle: () =>
          Effect.fail(new DatabaseError({ cause: new Error("secret") })),
      }
    );

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("secret");
  });

  it("grades an Attempt on the server and moves no Mistake Pattern", async () => {
    const exercise = await firstExercise();
    const response = await post(
      `/api/exercises/${exercise?.id ?? ""}/attempts`,
      { answer: "on" }
    );

    expect(await response.json()).toMatchObject({
      explanation: "Depend pede on.",
      isCorrect: true,
    });
    const patterns = await runtime.runPromise(
      Effect.gen(function* () {
        const db = yield* Database;
        return yield* db.run((client) => client.select().from(mistakePatterns));
      })
    );
    expect(patterns).toEqual([]);
  });
});
