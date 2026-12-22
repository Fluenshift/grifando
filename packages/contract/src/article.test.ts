import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { ARTICLE_EXCERPT_MAX_LENGTH, Article } from "./article";

const article = {
  author: "Wikipedia contributors",
  excerpt: "Rust is a programming language.",
  id: "wikipedia:Rust_(programming_language)",
  licence: {
    name: "CC BY-SA 4.0",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  source: "wikipedia",
  tags: ["BACKEND"],
  title: "Rust (programming language)",
  url: "https://en.wikipedia.org/wiki/Rust_(programming_language)",
};

const decode = Schema.decodeUnknownSync(Article);

describe("Article", () => {
  it("accepts an excerpt of exactly the cap", () => {
    expect(
      decode({ ...article, excerpt: "a".repeat(ARTICLE_EXCERPT_MAX_LENGTH) })
        .excerpt.length
    ).toBe(1200);
  });

  it("refuses an excerpt over the cap", () => {
    expect(() =>
      decode({
        ...article,
        excerpt: "a".repeat(ARTICLE_EXCERPT_MAX_LENGTH + 1),
      })
    ).toThrow(/.+/u);
  });

  it("refuses a source outside the two Article Sources", () => {
    expect(() => decode({ ...article, source: "dev.to" })).toThrow(/.+/u);
  });

  it("refuses an Article with no licence name", () => {
    expect(() =>
      decode({ ...article, licence: { ...article.licence, name: "" } })
    ).toThrow(/.+/u);
  });
});
