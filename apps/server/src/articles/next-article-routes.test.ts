// POST /api/articles/next on a fresh PGlite database (RD-01, RD-05, RD-06, RD-15). A fake `fetch`
// stands for both Article Sources, and a test header names the Learner.
import { rm } from "node:fs/promises";

import type {
  Article,
  ErrorCategory,
  GeneratedExercise,
  LearnerId,
  NextArticle,
  WritingSampleOrigin,
} from "@grifando/contract";
import { CURRENT_RUBRIC_VERSION } from "@grifando/core/rubric-v1";
import { DatabaseError } from "@grifando/db";
import type { Database } from "@grifando/db";
import { Effect, Layer, ManagedRuntime, Option } from "effect";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app";
import type { AppBoundaries } from "../app";
import { persistEvaluation } from "../history/learning-history";
import { CurrentLearner, LearnerIdentity } from "../learner-identity";
import { ensureLearner } from "../session/ensure-learner";
import { makeTemporaryDatabase } from "../test/database";
import {
  copyExercisesToLearner,
  hashExcerpt,
  saveArticleExercises,
  upsertArticle,
} from "./article-repository";
import type { ArticleDensity } from "./article-repository";
import type { SourceClient } from "./article-sources";
import { nextArticle } from "./next-article";
import { TopicRefresh } from "./topic-refresh";
import { WIKIPEDIA_SEEDS } from "./wikipedia";

const learnerFromHeader = Layer.succeed(
  LearnerIdentity,
  LearnerIdentity.of({
    identify: (request) =>
      Effect.succeed(
        (request.headers.get("x-test-learner") ?? "visitor-1") as LearnerId
      ),
  })
);

const offline: SourceClient["fetch"] = () =>
  Promise.reject(new TypeError("offline"));

// The network of every request; a case swaps it before it posts.
let fetch: SourceClient["fetch"];

const runtimeFor = (
  temporary: Awaited<ReturnType<typeof makeTemporaryDatabase>>
) =>
  ManagedRuntime.make(
    Layer.mergeAll(
      temporary.layer,
      learnerFromHeader,
      TopicRefresh.from({
        fetch: (url, init) => fetch(url, init),
        userAgent: "Grifando/1.0 (ops@example.org)",
      })
    )
  );

let database: Awaited<ReturnType<typeof makeTemporaryDatabase>>;
let runtime: ReturnType<typeof runtimeFor>;

beforeEach(async () => {
  fetch = offline;
  database = await makeTemporaryDatabase();
  runtime = runtimeFor(database);
});

afterEach(async () => {
  await runtime.dispose();
  await rm(database.directory, { force: true, recursive: true });
});

const appOf = (boundaries: AppBoundaries<Database | TopicRefresh>) =>
  createApp({
    limits: {
      bodyMaxBytes: 256 * 1024,
      codeMaxCharacters: Option.none(),
      sampleMaxBytes: 32 * 1024,
      sampleMaxCharacters: Option.none(),
    },
    profile: "local",
    runtime,
    serveWeb: false,
    webDistPath: "unused",
    ...boundaries,
  });

const post = (
  body: unknown,
  boundaries: AppBoundaries<Database | TopicRefresh> = {}
) =>
  appOf({ nextArticle, ...boundaries }).request(
    new Request("http://localhost/api/articles/next", {
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
      method: "POST",
    })
  );

const ask = async (body: unknown) => {
  const response = await post(body);
  expect(response.status).toBe(200);
  return (await response.json()) as NextArticle;
};

const idOf = (answer: NextArticle) =>
  answer.status === "article" ? answer.article.id : answer.status;

const exercise: GeneratedExercise = {
  acceptableAnswers: ["on"],
  explanation: "Depend pede on.",
  instruction: "Fill the blank.",
  template: "It depends ______ the cache.",
  type: "FILL_BLANK",
};

const article = (id: string, over: Partial<Article> = {}): Article => ({
  author: "Wikipedia contributors",
  excerpt: `An excerpt of ${id}.`,
  id,
  licence: {
    name: "CC BY-SA 4.0",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  source: "wikipedia",
  tags: ["DATABASES"],
  title: id,
  url: `https://en.wikipedia.org/wiki/${id}`,
  ...over,
});

const store = (stored: Article, density?: ArticleDensity) =>
  runtime.runPromise(
    Effect.gen(function* () {
      yield* upsertArticle(stored);
      if (density !== undefined) {
        yield* saveArticleExercises(
          stored.id,
          { density, exercises: [exercise], model: "test-model" },
          hashExcerpt(stored.excerpt)
        );
      }
    })
  );

const visitor = CurrentLearner.of({ id: "visitor-1" as LearnerId });

const open = (id: string) =>
  runtime.runPromise(
    Effect.gen(function* () {
      yield* ensureLearner();
      yield* copyExercisesToLearner(id);
    }).pipe(Effect.provideService(CurrentLearner, visitor))
  );

const evaluated = (
  id: string,
  category: ErrorCategory,
  origin: WritingSampleOrigin = "work"
) =>
  runtime.runPromise(
    persistEvaluation({
      contentHash: id,
      evaluation: {
        band: "Clear",
        correctedText: "It depends on the cache.",
        evaluatedAt: "2026-12-01T12:00:00.000Z",
        evaluatedEnglishWordCount: 5,
        findings: [
          {
            byteEnd: 13,
            byteStart: 11,
            category,
            correction: "on",
            explanation: "Depend on.",
            originalText: "of",
            severity: "Minor",
          },
        ],
        id,
        model: "test-model",
        originalText: "It depends of the cache.",
        provider: "test",
        rubricVersion: CURRENT_RUBRIC_VERSION,
        score: 70,
        suggestions: [],
        summary: "One mistake.",
        textKind: "other",
      },
      latencyMilliseconds: 1,
      origin,
      submittedAt: "2026-12-01T12:00:00.000Z",
    }).pipe(Effect.provideService(CurrentLearner, visitor))
  );

const summaryOf = (url: string) => {
  const title = decodeURIComponent(url.split("/").at(-1) ?? "");
  return Response.json({
    content_urls: {
      desktop: { page: `https://en.wikipedia.org/wiki/${title}` },
    },
    extract: `${title} is a topic. It has a text.`,
    title,
    type: "standard",
  });
};

describe("POST /api/articles/next by the Learner's Findings", () => {
  beforeEach(async () => {
    await store(article("articles"), { Article: 9, Preposition: 1 });
    await store(article("prepositions"), { Article: 1, Preposition: 9 });
  });

  it("answers the preposition-dense Article for a history heavy in Preposition", async () => {
    await evaluated("e1", "Preposition");

    const answer = await ask({});

    expect(answer).toEqual({
      article: article("prepositions"),
      status: "article",
    });
  });

  it("passes over an Article the Learner opened, and one skipped in this visit", async () => {
    await evaluated("e1", "Preposition");
    await open("prepositions");

    expect(idOf(await ask({}))).toBe("articles");
    expect(idOf(await ask({ skip: ["articles"] }))).toBe("topic-needed");
  });

  it("asks for a topic without history", async () => {
    expect(await ask({})).toEqual({ status: "topic-needed" });
  });

  it("asks for a topic when no Article is dense in the Learner's categories", async () => {
    await evaluated("e1", "Spelling");

    expect(await ask({})).toEqual({ status: "topic-needed" });
  });

  it("finds an Article nobody opened yet by what its excerpt shows", async () => {
    await evaluated("e1", "Verb form/tense");
    await store(
      article("unopened", {
        excerpt: "The build was broken and has been fixed.",
      })
    );

    expect(idOf(await ask({}))).toBe("unopened");
  });

  it("leaves practice-origin Findings out of the history", async () => {
    await evaluated("p1", "Preposition", "practice");

    expect(await ask({})).toEqual({ status: "topic-needed" });
  });

  it("reads no arXiv Article unless the Learner asks for the advanced ones", async () => {
    await evaluated("e1", "Preposition");
    await store(article("arxiv:1", { source: "arxiv" }), { Preposition: 20 });

    expect(idOf(await ask({}))).toBe("prepositions");
    expect(idOf(await ask({ advanced: true }))).toBe("arxiv:1");
  });

  it("asks no source, since only stored Articles have a density", async () => {
    fetch = vi.fn<SourceClient["fetch"]>(offline);
    await ask({});

    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("POST /api/articles/next by topic", () => {
  it("answers a stored Article with the topic's tag, and asks no source", async () => {
    fetch = vi.fn<SourceClient["fetch"]>(offline);
    await store(article("git", { tags: ["GIT"] }));
    await store(article("db"));

    expect(idOf(await ask({ topic: "DATABASES" }))).toBe("db");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reads the topic's pages alone when none is stored", async () => {
    const read = vi.fn<SourceClient["fetch"]>((url) =>
      Promise.resolve(summaryOf(url))
    );
    fetch = read;

    expect(idOf(await ask({ topic: "GIT" }))).toBe("wikipedia:Git");
    expect(read.mock.calls.map(([url]) => url)).toEqual(
      WIKIPEDIA_SEEDS.filter(({ tags }) => tags.includes("GIT")).map(
        ({ title }) =>
          `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`
      )
    );
  });

  it("says there is none when the source fails and nothing is stored, and does not ask again at once", async () => {
    const read = vi.fn<SourceClient["fetch"]>(offline);
    fetch = read;

    expect(await ask({ topic: "GIT" })).toEqual({ status: "empty" });
    const asked = read.mock.calls.length;
    expect(await ask({ topic: "GIT" })).toEqual({ status: "empty" });
    expect(read).toHaveBeenCalledTimes(asked);
  });

  it("reads one topic while another topic's source is still answering", async () => {
    const waiting = Promise.withResolvers<Response>();
    fetch = (url) =>
      url.endsWith("/Git") ? waiting.promise : Promise.resolve(summaryOf(url));
    const git = ask({ topic: "GIT" });

    expect(idOf(await ask({ topic: "AI" }))).toMatch(/^wikipedia:/u);
    waiting.resolve(summaryOf("https://en.wikipedia.org/Git"));
    expect(idOf(await git)).toMatch(/^wikipedia:/u);
  });

  it("gives another read Article before one skipped in this visit", async () => {
    await store(article("db"), { Article: 9 });
    await store(article("index"), { Article: 1 });
    await open("db");
    await open("index");

    expect(idOf(await ask({ skip: ["db"], topic: "DATABASES" }))).toBe("index");
  });

  it("answers an Article already read when the source gives no other", async () => {
    await store(article("db"), { Article: 1 });
    await open("db");

    expect(idOf(await ask({ topic: "DATABASES" }))).toBe("db");
  });
});

describe("the edge of POST /api/articles/next", () => {
  it("refuses a topic outside the fixed list", async () => {
    const response = await post({ topic: "what I typed" });

    expect(response.status).toBe(400);
  });

  it("answers 500 without a cause when the database fails", async () => {
    const response = await post(
      {},
      {
        nextArticle: () =>
          Effect.fail(new DatabaseError({ cause: new Error("secret") })),
      }
    );

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("secret");
  });

  it("answers 503 when Leitura is not set up", async () => {
    const response = await appOf({}).request(
      new Request("http://localhost/api/articles/next", {
        body: "{}",
        headers: { "content-type": "application/json" },
        method: "POST",
      })
    );

    expect(response.status).toBe(503);
  });
});
