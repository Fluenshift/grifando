// The sentence of a text around a span, for the Exercise's notes (#424): the Learner's own
// sentence where a Mistake Pattern last appeared. A sentence ends at `.`, `!` or `?` before a
// space, or at a line break. Each side keeps at most CONTEXT_LIMIT characters, cut at a space.
import { decodeUtf8, encodeUtf8, isUtf8ByteBoundary } from "./utf8";

export interface SentenceAround {
  readonly after: string;
  readonly before: string;
  readonly span: string;
}

const CONTEXT_LIMIT = 80;

const ELLIPSIS = "…";

// Where the sentence holding `start` begins: after the last sentence end before it.
const sentenceBeginning = (text: string, start: number): number => {
  let beginning = 0;
  for (const match of text.slice(0, start).matchAll(/[.!?](?=\s)|\n/gu)) {
    beginning = match.index + match[0].length;
  }
  return beginning;
};

// Where the sentence holding `end` stops: after its end mark, or before its line break.
const sentenceStop = (text: string, end: number): number => {
  const match = /[.!?](?=\s|$)|(?=\r?\n)/u.exec(text.slice(end));
  return match === null ? text.length : end + match.index + match[0].length;
};

// The last CONTEXT_LIMIT characters of the words before a span, from a word's start.
const keepLast = (before: string): string => {
  if (before.length <= CONTEXT_LIMIT) {
    return before;
  }
  const tail = before.slice(-CONTEXT_LIMIT);
  const space = tail.indexOf(" ");
  return `${ELLIPSIS}${space === -1 ? tail : tail.slice(space + 1)}`;
};

// The first CONTEXT_LIMIT characters of the words after a span, up to a word's end.
const keepFirst = (after: string): string => {
  if (after.length <= CONTEXT_LIMIT) {
    return after;
  }
  const head = after.slice(0, CONTEXT_LIMIT);
  const space = head.lastIndexOf(" ");
  return `${space <= 0 ? head : head.slice(0, space)}${ELLIPSIS}`;
};

/** The sentence around the span between two character offsets of the text. */
export const sentenceAround = (
  text: string,
  start: number,
  end: number
): SentenceAround => ({
  after: keepFirst(text.slice(end, sentenceStop(text, end)).trimEnd()),
  before: keepLast(
    text.slice(sentenceBeginning(text, start), start).trimStart()
  ),
  span: text.slice(start, end),
});

/**
 * The sentence around the span between two UTF-8 byte offsets of the text, as a Finding locates
 * its span; undefined when the offsets fall outside the text or inside a character.
 */
export const sentenceAroundBytes = (
  text: string,
  byteStart: number,
  byteEnd: number
): SentenceAround | undefined => {
  const bytes = encodeUtf8(text);
  if (
    byteStart < 0 ||
    byteStart > byteEnd ||
    byteEnd > bytes.byteLength ||
    !isUtf8ByteBoundary(bytes, byteStart) ||
    !isUtf8ByteBoundary(bytes, byteEnd)
  ) {
    return undefined;
  }
  return sentenceAround(
    text,
    decodeUtf8(bytes.slice(0, byteStart)).length,
    decodeUtf8(bytes.slice(0, byteEnd)).length
  );
};
