// The notes on the right page (docs/adr/0054, decision 3): one per Finding and one per
// Suggestion, written beside the text the way a teacher annotates a margin.
import type {
  EvaluationFinding,
  EvaluationSuggestion,
} from "@grifando/contract";

export const FindingNote = (_props: {
  readonly active?: boolean;
  readonly finding: EvaluationFinding;
  readonly id: string;
  readonly number: number;
  readonly onActiveChange?: (active: boolean) => void;
}) => null;

export const SuggestionNote = (_props: {
  readonly active?: boolean;
  readonly id: string;
  readonly onActiveChange?: (active: boolean) => void;
  readonly suggestion: EvaluationSuggestion;
}) => null;
