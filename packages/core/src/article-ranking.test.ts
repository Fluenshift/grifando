import { describe, expect, it } from "vitest";

import { rankArticles } from "./article-ranking";

const prepositionDense = { density: { Article: 1, Preposition: 9 }, id: "p" };
const articleDense = { density: { Article: 9, Preposition: 1 }, id: "a" };

describe("rankArticles", () => {
  it("ranks the preposition-dense Article first for a history heavy in Preposition", () => {
    expect(
      rankArticles(
        [articleDense, prepositionDense],
        { Article: 1, Preposition: 12 },
        new Set()
      )
    ).toEqual(["p", "a"]);
  });

  it("ranks the article-dense Article first for a history heavy in Article", () => {
    expect(
      rankArticles(
        [prepositionDense, articleDense],
        { Article: 8, Preposition: 1 },
        new Set()
      )
    ).toEqual(["a", "p"]);
  });

  it("puts the top Article the Learner has not done first", () => {
    expect(
      rankArticles(
        [prepositionDense, articleDense],
        { Preposition: 5 },
        new Set(["p"])
      )
    ).toEqual(["a", "p"]);
  });

  it("puts an Article with no density after those with one", () => {
    expect(
      rankArticles(
        [{ density: null, id: "n" }, articleDense],
        { Preposition: 5 },
        new Set()
      )
    ).toEqual(["a", "n"]);
  });

  it("keeps the input order on equal scores", () => {
    expect(
      rankArticles(
        [
          { density: null, id: "x" },
          { density: null, id: "y" },
        ],
        {},
        new Set()
      )
    ).toEqual(["x", "y"]);
  });
});
