// Each case runs on a fresh PGlite database, for the local Learner.
import { rm } from "node:fs/promises";

import type { Article, GeneratedExercise } from "@grifando/contract";
import { Database, articles, exerciseAttempts } from "@grifando/db";
import { Effect } from "effect";
import type { Layer } from "effect";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  findExercise,
  listPendingExercises,
} from "../academy/exercise-repository";
import { CurrentLearner } from "../learner-identity";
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

  it("keeps the topics a cross-listed Article already had", async () => {
    await run(upsertArticle(article));
    await run(upsertArticle({ ...article, tags: ["AI", "SECURITY"] }));

    const stored = await run(findArticle(article.id));
    expect(stored?.article.tags.toSorted()).toEqual([
      "AI",
      "BACKEND",
      "SECURITY",
    ]);
  });

  it("copies the Exercises for a Learner no feature stored yet", async () => {
    await run(upsertArticle(article));
    await run(saveArticleExercises(article.id, written, HASH));

    expect(await run(copyExercisesToLearner(article.id))).toHaveLength(2);
  });

  it("gives the new Exercises once the excerpt changed, and keeps the answered old ones", async () => {
    await run(upsertArticle(article));
    await run(saveArticleExercises(article.id, written, HASH));
    const [answered, untouched] = await run(copyExercisesToLearner(article.id));
    await run(
      Effect.gen(function* () {
        const db = yield* Database;
        const learner = yield* CurrentLearner;
        return yield* db.run((client) =>
          client.insert(exerciseAttempts).values({
            exerciseId: answered?.id ?? "",
            feedback: "",
            id: "attempt-1",
            isCorrect: true,
            learnerAnswer: "is",
            learnerId: learner.id,
          })
        );
      })
    );

    const excerpt = "Rust is fast.";
    const next = { ...exercise, template: "Rust ______ fast." };
    await run(upsertArticle({ ...article, excerpt }));
    await run(
      saveArticleExercises(
        article.id,
        { ...written, exercises: [next] },
        hashExcerpt(excerpt)
      )
    );
    const copies = await run(copyExercisesToLearner(article.id));

    expect(copies.map(({ promptData }) => promptData)).toEqual([next]);
    expect(await run(findExercise(answered?.id ?? ""))).not.toBeNull();
    expect(await run(findExercise(untouched?.id ?? ""))).toBeNull();
    expect(await run(listPendingExercises())).toEqual([]);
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
