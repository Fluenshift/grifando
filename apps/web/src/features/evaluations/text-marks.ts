// Where a Writing Sample's Findings and Suggestions sit in its text, from the Judge's UTF-8 byte
// offsets or, when they miss, the next free occurrence of the original text. Moved from the spell
// checker, so every view of a marked text places its marks the same way.
import type {
  EvaluationFinding,
  EvaluationSuggestion,
} from "@grifando/contract";

export interface TextMark {
  readonly end: number;
  readonly finding?: EvaluationFinding;
  readonly id: string;
  readonly index: number;
  readonly kind: "finding" | "suggestion";
  readonly originalText: string;
  readonly start: number;
  readonly suggestion?: EvaluationSuggestion;
}

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder();

/** Convert UTF-8 byte offsets to JS character offsets if they match the expected text. */
const byteRangeToCharRange = (
  bytes: Uint8Array,
  byteStart?: number,
  byteEnd?: number,
  expected?: string
): { end: number; start: number } | null => {
  if (
    byteStart === undefined ||
    byteEnd === undefined ||
    byteStart < 0 ||
    byteEnd > bytes.length ||
    byteStart >= byteEnd
  ) {
    return null;
  }
  const slice = bytes.subarray(byteStart, byteEnd);
  const decoded = utf8Decoder.decode(slice);
  if (expected !== undefined && decoded !== expected) {
    return null;
  }
  const charStart = utf8Decoder.decode(bytes.subarray(0, byteStart)).length;
  return { end: charStart + decoded.length, start: charStart };
};

export const buildTextSpans = (
  text: string,
  findings: readonly EvaluationFinding[] = [],
  suggestions: readonly EvaluationSuggestion[] = []
): TextMark[] => {
  const marks: TextMark[] = [];
  const bytes = utf8Encoder.encode(text);

  const isOccupied = (start: number, end: number) =>
    marks.some((m) => start < m.end && end > m.start);

  // The byte range when it holds the text and is free, otherwise the next free occurrence of
  // the text after the cursor, or from the start.
  const locate = (
    item: EvaluationFinding | EvaluationSuggestion,
    searchCursor: number
  ) => {
    let range = byteRangeToCharRange(
      bytes,
      item.byteStart,
      item.byteEnd,
      item.originalText
    );
    let cursor = searchCursor;

    if (!range || isOccupied(range.start, range.end)) {
      let idx = text.indexOf(item.originalText, searchCursor);
      if (idx === -1) {
        idx = text.indexOf(item.originalText, 0);
      }
      if (idx !== -1 && !isOccupied(idx, idx + item.originalText.length)) {
        range = { end: idx + item.originalText.length, start: idx };
        cursor = range.end;
      }
    }

    return { cursor, range };
  };

  let searchCursor = 0;

  // Process findings first (demonstrable errors take precedence)
  for (const [i, finding] of findings.entries()) {
    const { cursor, range } = locate(finding, searchCursor);
    searchCursor = cursor;

    if (range) {
      marks.push({
        end: range.end,
        finding,
        id: `finding-${i}`,
        index: marks.length,
        kind: "finding",
        originalText: finding.originalText,
        start: range.start,
      });
    }
  }

  // Process suggestions
  searchCursor = 0;
  for (const [i, suggestion] of suggestions.entries()) {
    const { cursor, range } = locate(suggestion, searchCursor);
    searchCursor = cursor;

    if (range) {
      marks.push({
        end: range.end,
        id: `suggestion-${i}`,
        index: marks.length,
        kind: "suggestion",
        originalText: suggestion.originalText,
        start: range.start,
        suggestion,
      });
    }
  }

  // Sort by start position
  return marks.toSorted((a, b) => a.start - b.start);
};

export type TextSegment =
  | { readonly kind: "mark"; readonly mark: TextMark; readonly text: string }
  | { readonly kind: "text"; readonly text: string };

export const buildSegments = (
  text: string,
  marks: readonly TextMark[]
): TextSegment[] => {
  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const mark of marks) {
    if (mark.start > cursor) {
      segments.push({
        kind: "text",
        text: text.slice(cursor, mark.start),
      });
    }
    segments.push({
      kind: "mark",
      mark,
      text: text.slice(mark.start, mark.end),
    });
    cursor = mark.end;
  }

  if (cursor < text.length) {
    segments.push({
      kind: "text",
      text: text.slice(cursor),
    });
  }

  return segments;
};
