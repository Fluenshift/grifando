// Each case runs on a fresh PGlite database, for the local Learner.
import { rm } from "node:fs/promises";

import type { Article, GeneratedExercise } from "@grifando/contract";
import { Database, articles } from "@grifando/db";
import { Effect } from "effect";
import type { Layer } from "effect";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { listPendingExercises } from "../academy/exercise-repository";
import { ensureLearner } from "../session/ensure-learner";
import { makeTemporaryDatabase } from "../test/database";
import {
  copyExercisesToLearner,
  findArticle,
  hashExcerpt,
  listArticles,
  saveArticleExercises,
  upsertArticle,
} from "./article-repository";

let database: Awaited<ReturnType<typeof makeTemporaryDatabase>>;

const run = <A, E>(
  effect: Effect.Effect<A, E, Layer.Success<typeof database.layer>>
) => Effect.runPromise(effect.pipe(Effect.provide(database.layer)));

beforeEach(async () => {
  database = await makeTemporaryDatabase();
});

afterEach(async () => {
  await rm(database.directory, { force: true, recursive: true });
});

const article: Article = {
  author: "Wikipedia contributors",
  excerpt: "Rust is a programming language.",
  id: "wikipedia:Rust",
  licence: {
    name: "CC BY-SA 4.0",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  source: "wikipedia",
  tags: ["BACKEND", "SECURITY"],
  title: "Rust",
  url: "https://en.wikipedia.org/wiki/Rust",
};

const exercise: GeneratedExercise = {
  acceptableAnswers: ["is"],
  explanation: "Verbo to be.",
  instruction: "Fill the blank.",
  template: "Rust ______ a language.",
  type: "FILL_BLANK",
};

const HASH = hashExcerpt(article.excerpt);

const modelOf = async (id: string) => {
  const stored = await run(findArticle(id));
  return stored?.exercises?.model;
};

const written = {
  density: { Preposition: 3 },
  exercises: [exercise, { ...exercise, template: "Go ______ a language." }],
  model: "fake-model",
};

describe("articleRepository", () => {
  it("stores an Article and reads it back, with no Exercises yet", async () => {
    await run(upsertArticle(article));

    expect(await run(findArticle(article.id))).toMatchObject({
      article,
      exercises: null,
    });
  });

  it("refuses an excerpt over the cap before the database does", async () => {
    await expect(
      run(upsertArticle({ ...article, excerpt: "a".repeat(1201) }))
    ).rejects.toThrow(/cap/u);
  });

  it("enforces the cap in the database as well", async () => {
    await expect(
      run(
        Effect.gen(function* () {
          const db = yield* Database;
          return yield* db.run((client) =>
            client.insert(articles).values({
              author: "x",
              excerpt: "a".repeat(1201),
              excerptHash: "h",
              id: "x",
              licenceName: "x",
              licenceUrl: "x",
              source: "wikipedia",
              tags: [],
              title: "x",
              url: "x",
            })
          );
        })
      )
    ).rejects.toBeTruthy();
  });

  it("lists by tag", async () => {
    await run(upsertArticle(article));
    await run(
      upsertArticle({ ...article, id: "wikipedia:Git", tags: ["GIT"] })
    );

    const secure = await run(listArticles("SECURITY"));
    expect(secure.map((stored) => stored.article.id)).toEqual([
      "wikipedia:Rust",
    ]);
    expect(await run(listArticles())).toHaveLength(2);
  });

  it("keeps the first Exercises written and drops a second answer", async () => {
    await run(upsertArticle(article));

    expect(await run(saveArticleExercises(article.id, written, HASH))).toBe(
      true
    );
    expect(
      await run(
        saveArticleExercises(article.id, { ...written, model: "other" }, HASH)
      )
    ).toBe(false);
    expect(await modelOf(article.id)).toBe("fake-model");
  });

  it("drops Exercises written from an excerpt that changed meanwhile", async () => {
    await run(upsertArticle({ ...article, excerpt: "Rust is fast." }));

    expect(await run(saveArticleExercises(article.id, written, HASH))).toBe(
      false
    );
  });

  it("clears the Exercises when the excerpt changes, and keeps them when it does not", async () => {
    await run(upsertArticle(article));
    await run(saveArticleExercises(article.id, written, HASH));

    await run(upsertArticle({ ...article, title: "Rust language" }));
    expect(await modelOf(article.id)).toBe("fake-model");

    await run(upsertArticle({ ...article, excerpt: "Rust is fast." }));
    expect(await modelOf(article.id)).toBeUndefined();
  });

  it("copies the Exercises to the Learner once, in order, out of the pending list", async () => {
    await run(upsertArticle(article));
    await run(saveArticleExercises(article.id, written, HASH));
    await run(ensureLearner());

    const first = await run(copyExercisesToLearner(article.id));
    const second = await run(copyExercisesToLearner(article.id));

    expect(first.map(({ promptData }) => promptData)).toEqual(
      written.exercises
    );
    expect(second.map(({ id }) => id)).toEqual(first.map(({ id }) => id));
    expect(await run(listPendingExercises())).toEqual([]);
  });

  it("copies nothing for an Article without Exercises", async () => {
    await run(upsertArticle(article));

    expect(await run(copyExercisesToLearner(article.id))).toEqual([]);
  });
});
