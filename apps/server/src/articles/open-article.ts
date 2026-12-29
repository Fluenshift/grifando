// Opens an Article for the Learner: its Exercises, written once and shared (RD-07, RD-08), copied
// to the Learner so that the Attempt routes grade them (RD-09).
import type { Article } from "@grifando/contract";
import { Effect } from "effect";

import { trainerForRequest } from "../academy/academy-requests";
import { NotFoundError } from "../academy/errors";
import {
  copyExercisesToLearner,
  findArticle,
  saveArticleExercises,
} from "./article-repository";

// Only a miss resolves a key, so an Article somebody opened before costs nothing and needs none.
const writeExercises = Effect.fn("OpenArticle.writeExercises")(function* (
  headers: Headers,
  article: Article,
  excerptHash: string
) {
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
    const { article, excerptHash } = stored;
    if (stored.exercises === null) {
      yield* writeExercises(headers, article, excerptHash);
    }
    const copies = yield* copyExercisesToLearner(article.id);
    return {
      article,
      exercises: copies.map((copy) => ({ ...copy, pattern: null })),
    };
  }
);
