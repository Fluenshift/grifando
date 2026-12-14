import { describe, expect, it } from "vitest";

import { sentenceAround, sentenceAroundBytes } from "./sentence";

// The character range of the first time a span appears in a text.
const rangeOf = (text: string, span: string) => {
  const start = text.indexOf(span);
  return [start, start + span.length] as const;
};

// A run of distinct words: word0, word1 and so on.
const words = (count: number) =>
  Array.from({ length: count }, (_, index) => `word${index}`).join(" ");

describe("sentenceAround", () => {
  it("takes the sentence around a span, without the sentences beside it", () => {
    const text =
      "Fixes the cache. Before, the profile service depended of the event bus. Now it reads the store.";

    expect(sentenceAround(text, ...rangeOf(text, "depended of"))).toEqual({
      after: " the event bus.",
      before: "Before, the profile service ",
      span: "depended of",
    });
  });

  it("ends a sentence at a line break, and at a question or an exclamation", () => {
    const text = "Why?\n  the job depends of the queue\nDone! It works";

    expect(sentenceAround(text, ...rangeOf(text, "depends of"))).toEqual({
      after: " the queue",
      before: "the job ",
      span: "depends of",
    });
  });

  it("keeps a period that ends no sentence, as in a file name", () => {
    const text = "I edited config.ts and it depend of the env. Then it broke.";

    expect(sentenceAround(text, ...rangeOf(text, "depend of"))).toEqual({
      after: " the env.",
      before: "I edited config.ts and it ",
      span: "depend of",
    });
  });

  it("cuts a long side at a space, and marks the cut", () => {
    const text = `${words(30)} depends of ${words(30)}.`;

    const { after, before } = sentenceAround(
      text,
      ...rangeOf(text, "depends of")
    );

    expect(before.startsWith("…word")).toBe(true);
    expect(before.length).toBeLessThanOrEqual(81);
    expect(before.endsWith("word29 ")).toBe(true);
    expect(after.startsWith(" word0 word1")).toBe(true);
    expect(after.endsWith("…")).toBe(true);
    expect(after.length).toBeLessThanOrEqual(81);
  });
});

describe("sentenceAroundBytes", () => {
  it("reads the span by its UTF-8 byte offsets", () => {
    const text = "Olá, time! O serviço depended of the bus.";
    const bytes = new TextEncoder();
    const [start, end] = rangeOf(text, "depended of");
    const byteStart = bytes.encode(text.slice(0, start)).byteLength;
    const byteEnd = bytes.encode(text.slice(0, end)).byteLength;

    expect(sentenceAroundBytes(text, byteStart, byteEnd)).toEqual({
      after: " the bus.",
      before: "O serviço ",
      span: "depended of",
    });
  });

  it("answers undefined for offsets outside the text or inside a character", () => {
    const text = "Olá, time.";

    expect(sentenceAroundBytes(text, 0, 64)).toBeUndefined();
    expect(sentenceAroundBytes(text, 3, 5)).toBeUndefined();
    expect(sentenceAroundBytes(text, 5, 3)).toBeUndefined();
  });
});
