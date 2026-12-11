// The notes on the right page (docs/adr/0054, decision 3): one per Finding and one per
// Suggestion, written beside the text the way a teacher annotates a margin.
import type {
  EvaluationFinding,
  EvaluationSuggestion,
  FindingSeverity,
} from "@grifando/contract";
import { cn } from "@grifando/ui/utils";
import type { ReactNode } from "react";

import { ERROR_CATEGORY_WORDS, FINDING_SEVERITY_WORDS } from "../../words";

const SEVERITY_TAG: Readonly<Record<FindingSeverity, string>> = {
  Major: "border-[#f0b4b4] bg-[#fdeaea] text-[#8f1414]",
  Minor: "",
  Moderate: "border-[#efc2a6] bg-[#fdf0e6] text-[#8a2c0a]",
};

/** A small tag under a note: an Error Category, a Finding Severity, Vem do português. */
export const Tag = ({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) => (
  <span
    className={cn(
      "border-rule bg-paper-2 text-ink-2 rounded-full border px-2 py-px text-[11.5px]",
      className
    )}
  >
    {children}
  </span>
);

const NOTE_CLASS =
  "border-rule relative border-b pb-3 last:border-b-0 data-[active=true]:before:bg-pen before:absolute before:top-0.5 before:bottom-3 before:-left-3.5 before:w-[3px] before:rounded-sm";

const activeHandlers = (onActiveChange?: (active: boolean) => void) => ({
  onBlur: () => onActiveChange?.(false),
  onFocus: () => onActiveChange?.(true),
  onMouseEnter: () => onActiveChange?.(true),
  onMouseLeave: () => onActiveChange?.(false),
});

export const FindingNote = ({
  active = false,
  finding,
  id,
  number,
  onActiveChange,
}: {
  readonly active?: boolean;
  readonly finding: EvaluationFinding;
  readonly id: string;
  readonly number: number;
  readonly onActiveChange?: (active: boolean) => void;
}) => (
  <li
    className={NOTE_CLASS}
    data-active={active ? "true" : undefined}
    id={id}
    {...activeHandlers(onActiveChange)}
  >
    <div className="flex flex-wrap items-baseline gap-2">
      <span className="border-pen text-pen inline-grid size-[21px] shrink-0 place-items-center self-center rounded-full border-[1.5px] text-[11px] font-bold">
        <span aria-hidden="true">{number}</span>
        <span className="sr-only">Erro {number}</span>
      </span>
      <s
        className="text-ink-3 decoration-pen font-serif text-base decoration-[1.5px]"
        lang="en"
      >
        {finding.originalText}
      </s>
      <span className="pen text-[1.4em]" lang="en">
        {finding.correction}
      </span>
    </div>
    <p className="text-ink-2 mt-1.5 mb-2 text-sm">{finding.explanation}</p>
    <div className="flex flex-wrap gap-1.5">
      <Tag>{ERROR_CATEGORY_WORDS[finding.category]}</Tag>
      <Tag className={SEVERITY_TAG[finding.severity]}>
        {FINDING_SEVERITY_WORDS[finding.severity]}
      </Tag>
    </div>
  </li>
);

export const SuggestionNote = ({
  active = false,
  id,
  onActiveChange,
  suggestion,
}: {
  readonly active?: boolean;
  readonly id: string;
  readonly onActiveChange?: (active: boolean) => void;
  readonly suggestion: EvaluationSuggestion;
}) => (
  <li
    className={NOTE_CLASS}
    data-active={active ? "true" : undefined}
    id={id}
    {...activeHandlers(onActiveChange)}
  >
    <div className="flex flex-wrap items-baseline gap-2">
      <span className="border-pen-blue text-pen-blue inline-grid size-[21px] shrink-0 place-items-center self-center rounded-full border-[1.5px] text-[11px] font-bold">
        <span aria-hidden="true">s</span>
        <span className="sr-only">Sugestão</span>
      </span>
      <span
        className="font-pen text-pen-blue text-[1.32em] font-bold"
        lang="en"
      >
        {suggestion.alternative ?? suggestion.originalText}
      </span>
    </div>
    <p className="text-ink-2 mt-1.5 mb-2 text-sm">{suggestion.explanation}</p>
    <div className="flex flex-wrap gap-1.5">
      <Tag>Sugestão, não é erro</Tag>
    </div>
  </li>
);
