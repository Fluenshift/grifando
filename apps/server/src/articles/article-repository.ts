// The shared store of Articles (docs/adr/0062). An Article holds public text only, so no query
// here is scoped to a Learner except the copy of its Exercises that a Learner attempts.
import { createHash, randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

import { ARTICLE_EXCERPT_MAX_LENGTH } from "@grifando/contract";
import type {
  Article,
  ErrorCategory,
  GeneratedExercise,
  TechnicalCategory,
} from "@grifando/contract";
import {
  articles,
  Database,
  evaluationsView,
  exerciseAttempts,
  exercises,
  findingsView,
  learners,
} from "@grifando/db";
import {
  and,
  asc,
  count,
  eq,
  isNotNull,
  isNull,
  notExists,
  sql,
} from "drizzle-orm";
import { Effect } from "effect";

import { CurrentLearner } from "../learner-identity";

export type ArticleDensity = Partial<Record<ErrorCategory, number>>;

/** An Article as stored, with what the Trainer wrote for it, or null before it did. */
export interface StoredArticle {
  readonly article: Article;
  readonly excerptHash: string;
  readonly exercises: {
    readonly density: ArticleDensity;
    readonly exercises: readonly GeneratedExercise[];
    readonly model: string;
  } | null;
}

export const hashExcerpt = (excerpt: string): string =>
  createHash("sha256").update(excerpt).digest("hex");

const toStored = (row: typeof articles.$inferSelect): StoredArticle => ({
  article: {
    author: row.author,
    excerpt: row.excerpt,
    id: row.id,
    licence: { name: row.licenceName, url: row.licenceUrl },
    source: row.source as Article["source"],
    tags: row.tags as TechnicalCategory[],
    title: row.title,
    url: row.url,
  },
  excerptHash: row.excerptHash,
  exercises:
    row.exercises === null ||
    row.density === null ||
    row.exercisesModel === null
      ? null
      : {
          density: row.density as ArticleDensity,
          exercises: row.exercises as GeneratedExercise[],
          model: row.exercisesModel,
        },
});

// Stores an Article, or refreshes it. A changed excerpt drops the Exercises written for the old
// one (RD-07: they are keyed by the Article's id and the hash of its excerpt). Refuses an excerpt
// over the cap before the database does.
export const upsertArticle = Effect.fn("ArticleRepository.upsertArticle")(
  function* (article: Article) {
    if (article.excerpt.length > ARTICLE_EXCERPT_MAX_LENGTH) {
      return yield* Effect.die(
        new Error("An Article's excerpt is over the cap")
      );
    }
    const database = yield* Database;
    const excerptHash = hashExcerpt(article.excerpt);
    const values = {
      author: article.author,
      excerpt: article.excerpt,
      excerptHash,
      id: article.id,
      licenceName: article.licence.name,
      licenceUrl: article.licence.url,
      source: article.source,
      tags: article.tags,
      title: article.title,
      url: article.url,
    };
    const [row] = yield* database.run((client) =>
      client
        .insert(articles)
        .values(values)
        .onConflictDoUpdate({
          set: {
            ...values,
            density: sql`case when ${articles.excerptHash} = ${excerptHash} then ${articles.density} end`,
            exercises: sql`case when ${articles.excerptHash} = ${excerptHash} then ${articles.exercises} end`,
            exercisesModel: sql`case when ${articles.excerptHash} = ${excerptHash} then ${articles.exercisesModel} end`,
            // A paper of two arXiv categories comes once from each, with the topics of that one.
            tags: sql`(select jsonb_agg(distinct tag) from jsonb_array_elements(${articles.tags} || excluded.tags) as tag)`,
            updatedAt: new Date(),
          },
          target: articles.id,
        })
        .returning()
    );
    if (row === undefined) {
      return yield* Effect.die(new Error("The upsert returned no Article"));
    }
    return toStored(row);
  }
);

export const findArticle = Effect.fn("ArticleRepository.findArticle")(
  function* (id: string) {
    const database = yield* Database;
    const [row] = yield* database.run((client) =>
      client.select().from(articles).where(eq(articles.id, id))
    );
    return row === undefined ? null : toStored(row);
  }
);

/** The stored Articles, oldest first, only those with `tag` when one is given. */
export const listArticles = Effect.fn("ArticleRepository.listArticles")(
  function* (tag?: TechnicalCategory) {
    const database = yield* Database;
    const rows = yield* database.run((client) =>
      client
        .select()
        .from(articles)
        .where(
          tag === undefined
            ? undefined
            : sql`${articles.tags} @> ${JSON.stringify([tag])}::jsonb`
        )
        .orderBy(asc(articles.createdAt), asc(articles.id))
    );
    return rows.map(toStored);
  }
);

// Written once: true when this call stored them, false when an earlier call already had (two
// Learners racing on a miss), so the second answer is dropped and every Learner shares one.
export const saveArticleExercises = Effect.fn(
  "ArticleRepository.saveArticleExercises"
)(function* (
  id: string,
  written: {
    readonly density: ArticleDensity;
    readonly exercises: readonly GeneratedExercise[];
    readonly model: string;
  },
  excerptHash: string
) {
  const database = yield* Database;
  const saved = yield* database.run((client) =>
    client
      .update(articles)
      .set({
        density: written.density,
        exercises: written.exercises,
        exercisesModel: written.model,
      })
      .where(
        and(
          eq(articles.id, id),
          // The excerpt the Exercises were written from, unless a refresh changed it meanwhile.
          eq(articles.excerptHash, excerptHash),
          isNull(articles.exercises)
        )
      )
      .returning({ id: articles.id })
  );
  return saved.length > 0;
});

const copiesOf = Effect.fn("ArticleRepository.copiesOf")(function* (
  articleId: string
) {
  const database = yield* Database;
  const learner = yield* CurrentLearner;
  return yield* database.run((client) =>
    client
      .select({
        id: exercises.id,
        promptData: exercises.promptData,
        type: exercises.type,
      })
      .from(exercises)
      .where(
        and(
          eq(exercises.learnerId, learner.id),
          eq(exercises.articleId, articleId)
        )
      )
      .orderBy(asc(exercises.articlePosition))
  );
});

// Lets go of the copies made from an earlier excerpt: one with an Attempt stays as the Learner's
// practice, off the Article; one without goes, or it would join the pending list.
const releaseCopies = Effect.fn("ArticleRepository.releaseCopies")(function* (
  articleId: string
) {
  const database = yield* Database;
  const learner = yield* CurrentLearner;
  const copies = and(
    eq(exercises.learnerId, learner.id),
    eq(exercises.articleId, articleId)
  );
  yield* database.run((client) =>
    client.transaction((transaction) =>
      transaction
        .delete(exercises)
        .where(
          and(
            copies,
            notExists(
              transaction
                .select({ id: exerciseAttempts.id })
                .from(exerciseAttempts)
                .where(eq(exerciseAttempts.exerciseId, exercises.id))
            )
          )
        )
        .then(() =>
          transaction
            .update(exercises)
            .set({ articleId: null, articlePosition: null })
            .where(copies)
        )
    )
  );
});

// The Learner's own copies of an Article's Exercises, in the Article's order, so the Attempt
// routes grade them as any Exercise. Idempotent while the Article's Exercises stay the same. They
// name no Mistake Pattern and carry no difficulty, so an Attempt moves no Mastery Level (RD-09).
// Opening an Article may be the first thing a Learner does, so the Learner is recorded first.
export const copyExercisesToLearner = Effect.fn(
  "ArticleRepository.copyExercisesToLearner"
)(function* (articleId: string) {
  const database = yield* Database;
  const learner = yield* CurrentLearner;
  const stored = yield* findArticle(articleId);
  if (stored === null || stored.exercises === null) {
    return [];
  }
  const { exercises: written, model } = stored.exercises;
  const held = yield* copiesOf(articleId);
  if (
    held.length > 0 &&
    !isDeepStrictEqual(
      held.map(({ promptData }) => promptData),
      written
    )
  ) {
    yield* releaseCopies(articleId);
  }
  yield* database.run((client) =>
    client
      .insert(learners)
      .values({ id: learner.id })
      .onConflictDoNothing()
      .then(() =>
        client
          .insert(exercises)
          .values(
            written.map((promptData, position) => ({
              articleId,
              articlePosition: position,
              id: randomUUID(),
              learnerId: learner.id,
              model,
              promptData,
              type: promptData.type,
            }))
          )
          .onConflictDoNothing()
      )
  );
  const rows = yield* copiesOf(articleId);
  return rows.map(({ id, promptData, type }) => ({
    id,
    promptData: promptData as GeneratedExercise,
    type,
  }));
});

// The Articles the Learner opened: opening one copies its Exercises to the Learner, so the copies
// are the record.
export const listOpenedArticleIds = Effect.fn(
  "ArticleRepository.listOpenedArticleIds"
)(function* () {
  const database = yield* Database;
  const learner = yield* CurrentLearner;
  const rows = yield* database.run((client) =>
    client
      .selectDistinct({ id: exercises.articleId })
      .from(exercises)
      .where(
        and(eq(exercises.learnerId, learner.id), isNotNull(exercises.articleId))
      )
  );
  return rows.flatMap(({ id }) => (id === null ? [] : [id]));
});

// How many Findings of each Error Category the Learner's work-origin Evaluations hold: the
// history that ranks the Articles (RD-05, docs/adr/0030).
export const countWorkFindings = Effect.fn(
  "ArticleRepository.countWorkFindings"
)(function* () {
  const database = yield* Database;
  const learner = yield* CurrentLearner;
  const rows = yield* database.run((client) =>
    client
      .select({ category: findingsView.category, findings: count() })
      .from(findingsView)
      .innerJoin(
        evaluationsView,
        and(
          eq(evaluationsView.learnerId, findingsView.learnerId),
          eq(evaluationsView.id, findingsView.evaluationId)
        )
      )
      .where(
        and(
          eq(findingsView.learnerId, learner.id),
          eq(evaluationsView.origin, "work")
        )
      )
      .groupBy(findingsView.category)
  );
  return Object.fromEntries(
    rows.map(({ category, findings }) => [category, findings])
  ) as ArticleDensity;
});
