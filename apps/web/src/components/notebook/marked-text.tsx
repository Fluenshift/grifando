// A Writing Sample on ruled lines with its marks (docs/adr/0054, decision 3): each Finding under
// the highlighter with its number and its Correction written in pen above it, each Suggestion
// with a dotted blue underline.
import type {
  EvaluationFinding,
  EvaluationSuggestion,
} from "@grifando/contract";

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

export const MarkedText = (_props: MarkedTextProps) => null;
