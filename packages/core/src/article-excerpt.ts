import { ARTICLE_EXCERPT_MAX_LENGTH } from "@grifando/contract";

const ELLIPSIS = "…";

/**
 * Cuts a text to an Article excerpt of at most `max` characters (RD-01, RD-02): whole, when it
 * fits; else at the last sentence end that leaves more than half the cap, else at the last word
 * with an ellipsis.
 */
export const cutExcerpt = (
  text: string,
  max = ARTICLE_EXCERPT_MAX_LENGTH
): string => {
  const whole = text.replaceAll(/\s+/gu, " ").trim();
  if (whole.length <= max) {
    return whole;
  }
  const head = whole.slice(0, max);
  const sentenceEnd = Math.max(
    head.lastIndexOf(". "),
    head.lastIndexOf("! "),
    head.lastIndexOf("? ")
  );
  if (sentenceEnd + 1 > max / 2) {
    return head.slice(0, sentenceEnd + 1);
  }
  const room = whole.slice(0, max - ELLIPSIS.length);
  const wordEnd = room.lastIndexOf(" ");
  return `${wordEnd > 0 ? room.slice(0, wordEnd) : room}${ELLIPSIS}`;
};
