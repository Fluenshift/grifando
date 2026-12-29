// Opens an Article for the Learner: its Exercises, written once and shared (RD-07, RD-08), copied
// to the Learner so that the Attempt routes grade them (RD-09).
import type { Article } from "@grifando/contract";
import { Effect } from "effect";
import * as Semaphore from "effect/Semaphore";

import { trainerForRequest } from "../academy/academy-requests";
import { NotFoundError } from "../academy/errors";
import {
  copyExercisesToLearner,
  findArticle,
  saveArticleExercises,
} from "./article-repository";

// One lock per Article being written, so that two misses at once pay the Trainer once (RD-07). Only
// stored Articles get one, so there are never more than those.
// shortcut: it holds within one server process; two of them would need a lock in the database.
const locks = new Map<string, Semaphore.Semaphore>();

const lockOf = (articleId: string) => {
  const lock = locks.get(articleId) ?? Semaphore.makeUnsafe(1);
  locks.set(articleId, lock);
  return lock;
};

// Only a miss resolves a key, so an Article somebody opened before costs nothing and needs none.
const writeExercises = Effect.fn("OpenArticle.writeExercises")(function* (
  headers: Headers,
  id: Article["id"]
) {
  // Another Learner may have had them written while this one waited for the lock.
  const stored = yield* findArticle(id);
  if (stored === null || stored.exercises !== null) {
    return;
  }
  const { article, excerptHash } = stored;
  const trainer = yield* trainerForRequest(headers);
  const written = yield* trainer.writeArticleExercises({
    excerpt: article.excerpt,
    title: article.title,
  });
  yield* saveArticleExercises(article.id, written, excerptHash);
});

export const openArticleFor = Effect.fn("OpenArticle.openArticleFor")(
  function* (headers: Headers, articleId: string) {
    const stored = yield* findArticle(articleId);
    if (stored === null) {
      return yield* new NotFoundError({ resource: "Article" });
    }
    const { article } = stored;
    if (stored.exercises === null) {
      yield* lockOf(article.id).withPermits(1)(
        writeExercises(headers, article.id)
      );
    }
    const copies = yield* copyExercisesToLearner(article.id);
    // The source changed the excerpt while the Trainer wrote: nothing fits it yet, so a retry does.
    if (copies.length === 0) {
      return yield* Effect.die(new Error("The Article changed meanwhile"));
    }
    return {
      article,
      exercises: copies.map((copy) => ({ ...copy, pattern: null })),
    };
  }
);
