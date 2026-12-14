import { describe, expect, it } from "vitest";

import { promptLanguage } from "./prompt-language";

describe("promptLanguage", () => {
  it.each([
    ["Please fix the failing test and tell me why it broke.", "en"],
    ["Corrige o teste que está falhando e me explica por que quebrou.", "pt"],
    ["rode o build e see if the tests pass", "mixed"],
    ["Why does THE build fail?", "en"],
    ["ok", "unknown"],
    ["refactor src/app.ts", "unknown"],
  ])("tags %j as %s", (text, language) => {
    expect(promptLanguage(text)).toBe(language);
  });

  // Four English words to one Portuguese is English, one to four is Portuguese, three to one
  // either way is still mixed, and two function words are the least that tells a language.
  it.each([
    ["the and to of que", "en"],
    ["the que para com uma", "pt"],
    ["the and to que", "mixed"],
    ["the que para com", "mixed"],
    ["the que", "mixed"],
    ["the", "unknown"],
  ])("draws its lines at %j: %s", (text, language) => {
    expect(promptLanguage(text)).toBe(language);
  });

  it("counts a word with an apostrophe as the function word it is", () => {
    expect(promptLanguage("don't it's")).toBe("en");
  });
});
