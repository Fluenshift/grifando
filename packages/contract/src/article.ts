// An Article Leitura shows: public text by someone else, kept only as an excerpt with its credit
// (docs/specs/2026-12-21-article-reading.md, ADR 0062). Topics are the Technical Categories
// ("Temas técnicos"), so a Learner never types one.
import { Schema } from "effect";

import { PendingExercise, TechnicalCategorySchema } from "./academy";

export const ARTICLE_SOURCES = ["wikipedia", "arxiv"] as const;
export const ArticleSource = Schema.Literals(ARTICLE_SOURCES);
export type ArticleSource = typeof ArticleSource.Type;

// RD-01 and RD-02: nothing of an Article beyond this many characters is stored or shown.
export const ARTICLE_EXCERPT_MAX_LENGTH = 1200;

export const ArticleLicence = Schema.Struct({
  name: Schema.NonEmptyString,
  url: Schema.NonEmptyString,
});
export type ArticleLicence = typeof ArticleLicence.Type;

export const Article = Schema.Struct({
  author: Schema.String,
  excerpt: Schema.String.check(
    Schema.isMinLength(1),
    Schema.isMaxLength(ARTICLE_EXCERPT_MAX_LENGTH)
  ),
  id: Schema.NonEmptyString,
  licence: ArticleLicence,
  source: ArticleSource,
  tags: Schema.Array(TechnicalCategorySchema),
  title: Schema.NonEmptyString,
  url: Schema.NonEmptyString,
});
export type Article = typeof Article.Type;

// How many Articles a request may pass over: more than one source keeps for a topic.
const MAX_SKIPPED = 100;

/**
 * What the Learner asks Leitura to read next (RD-05, RD-06). A topic is one of a fixed list, and
 * it travels in the body, never in a URL (docs/adr/0008).
 */
export const NextArticleRequest = Schema.Struct({
  /** Reads arXiv abstracts, the "avançado" choice, instead of Wikipedia. */
  advanced: Schema.optionalKey(Schema.Boolean),
  /** The Articles the Learner passed over in this visit. */
  skip: Schema.optionalKey(
    Schema.Array(Schema.NonEmptyString).check(Schema.isMaxLength(MAX_SKIPPED))
  ),
  topic: Schema.optionalKey(TechnicalCategorySchema),
});
export type NextArticleRequest = typeof NextArticleRequest.Type;

/**
 * The next Article, or why there is none: the Learner has no Findings an unread Article fits, so
 * a topic is needed; or nothing is stored for the topic and its source gave nothing (RD-15).
 */
export const NextArticle = Schema.Union([
  Schema.Struct({ article: Article, status: Schema.Literal("article") }),
  Schema.Struct({ status: Schema.Literal("topic-needed") }),
  Schema.Struct({ status: Schema.Literal("empty") }),
]);
export type NextArticle = typeof NextArticle.Type;

/** The Article whose Exercises the Learner opens; its id travels in the body. */
export const OpenArticleRequest = Schema.Struct({
  articleId: Schema.NonEmptyString,
});
export type OpenArticleRequest = typeof OpenArticleRequest.Type;

/**
 * An Article with the Learner's own copy of its Exercises. The Article carries the credit and the
 * licence that its Exercises show too (RD-16).
 */
export const OpenedArticle = Schema.Struct({
  article: Article,
  exercises: Schema.Array(PendingExercise),
});
export type OpenedArticle = typeof OpenedArticle.Type;
