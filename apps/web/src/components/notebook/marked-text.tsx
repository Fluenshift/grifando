// A Writing Sample on ruled lines with its marks (docs/adr/0054, decision 3): each Finding under
// the highlighter with its number and its Correction written in pen above it, each Suggestion
// with a dotted blue underline. Hovering or focusing a mark reports it, so its note can light up.
import type {
  EvaluationFinding,
  EvaluationSuggestion,
} from "@grifando/contract";
import { cn } from "@grifando/ui/utils";
import { Fragment } from "react";

import {
  buildSegments,
  buildTextSpans,
} from "../../features/evaluations/text-marks";
import type { TextSegment } from "../../features/evaluations/text-marks";

export interface MarkedTextProps {
  /** The mark whose note is lit, as `finding-<index>` or `suggestion-<index>`. */
  readonly activeMarkId?: string | null;
  readonly className?: string;
  readonly findings: readonly EvaluationFinding[];
  /** Prefixes the ids of the notes the marks point at: `<prefix>-finding-<index>`. */
  readonly idPrefix: string;
  readonly onActiveMarkChange?: (id: string | null) => void;
  readonly suggestions: readonly EvaluationSuggestion[];
  readonly text: string;
}

/** Each segment with a key made of where it starts in the text. */
const keyedSegments = (segments: readonly TextSegment[]) => {
  const keyed: { key: string; segment: TextSegment }[] = [];
  let start = 0;
  for (const segment of segments) {
    keyed.push({ key: `${segment.kind}:${start}`, segment });
    start += segment.text.length;
  }
  return keyed;
};

/** The 1-based number of `finding-<index>`. */
const numberOf = (markId: string) =>
  Number(markId.slice("finding-".length)) + 1;

export const MarkedText = ({
  activeMarkId = null,
  className,
  findings,
  idPrefix,
  onActiveMarkChange,
  suggestions,
  text,
}: MarkedTextProps) => {
  const segments = buildSegments(
    text,
    buildTextSpans(text, findings, suggestions)
  );
  const report = (id: string | null) => () => onActiveMarkChange?.(id);

  return (
    <p
      className={cn(
        "marked-text ruled-text break-words whitespace-pre-wrap",
        className
      )}
      data-testid="marked-text"
      lang="en"
    >
      {keyedSegments(segments).map(({ key, segment }) => {
        if (segment.kind === "text") {
          return <Fragment key={key}>{segment.text}</Fragment>;
        }
        const { mark } = segment;
        const shared = {
          "aria-describedby": `${idPrefix}-${mark.id}`,
          "data-active": activeMarkId === mark.id ? "true" : undefined,
          onBlur: report(null),
          onFocus: report(mark.id),
          onMouseEnter: report(mark.id),
          onMouseLeave: report(null),
          tabIndex: 0,
        };
        if (mark.finding) {
          return (
            <mark key={key} {...shared}>
              {segment.text}
              <span aria-hidden="true" className="mark-correction">
                {mark.finding.correction}
              </span>
              <sup>{numberOf(mark.id)}</sup>
            </mark>
          );
        }
        return (
          <span className="mark-suggestion" key={key} {...shared}>
            {segment.text}
            <sup>s</sup>
          </span>
        );
      })}
    </p>
  );
};
