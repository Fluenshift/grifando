// The sentence of a text around a span, for the Exercise's notes (#424): the Learner's own
// sentence where a Mistake Pattern last appeared. A sentence ends at `.`, `!` or `?` before a
// space, or at a line break. Each side keeps at most CONTEXT_LIMIT characters, cut at a space.

export interface SentenceAround {
  readonly after: string;
  readonly before: string;
  readonly span: string;
}

/** The sentence around the span between two character offsets of the text. */
export const sentenceAround = (
  _text: string,
  _start: number,
  _end: number
): SentenceAround => ({ after: "", before: "", span: "" });

/**
 * The sentence around the span between two UTF-8 byte offsets of the text, as a Finding locates
 * its span; undefined when the offsets fall outside the text or inside a character.
 */
export const sentenceAroundBytes = (
  _text: string,
  _byteStart: number,
  _byteEnd: number
): SentenceAround | undefined => undefined;
