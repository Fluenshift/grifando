// An Article Leitura shows: public text by someone else, kept only as an excerpt with its credit
// (docs/specs/2026-12-21-article-reading.md, ADR 0062). Topics are the Technical Categories
// ("Temas técnicos"), so a Learner never types one.
import { Schema } from "effect";

import { TechnicalCategorySchema } from "./academy";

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
