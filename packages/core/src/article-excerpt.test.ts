import { describe, expect, it } from "vitest";

import { cutExcerpt } from "./article-excerpt";

describe("cutExcerpt", () => {
  it("keeps a text that fits, with its whitespace collapsed", () => {
    expect(cutExcerpt("  One   sentence.\n")).toBe("One sentence.");
  });

  it("cuts at the last sentence end that leaves more than half the cap", () => {
    expect(cutExcerpt("Aaaa bbbbbb. Cccc dddd eeee.", 20)).toBe("Aaaa bbbbbb.");
  });

  it("cuts at a word with an ellipsis when no sentence end is late enough", () => {
    expect(cutExcerpt("Aa. Bbbbbbbb cccccccc dddddddd", 20)).toBe(
      "Aa. Bbbbbbbb…"
    );
  });

  it("never exceeds the cap", () => {
    expect(cutExcerpt("word ".repeat(1000)).length).toBeLessThanOrEqual(1200);
    expect(cutExcerpt("x".repeat(5000)).length).toBe(1200);
  });
});
