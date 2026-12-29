import { describe, expect, it } from "vitest";

import { excerptDensity } from "./article-density";

describe("excerptDensity", () => {
  it("scores the categories a word list can find, by the share of sentences that show them", () => {
    expect(
      excerptDensity("The cache is fast. Data moves in blocks. Go, then stop.")
    ).toEqual({
      Article: 10 / 3,
      Preposition: 10 / 3,
      "Punctuation/capitalization": 10 / 3,
      "Verb form/tense": 10 / 3,
    });
  });

  it("finds whole words only, and nothing in an empty excerpt", () => {
    expect(excerptDensity("Theory informs android builds.")).toEqual({});
    expect(excerptDensity("")).toEqual({});
  });
});
