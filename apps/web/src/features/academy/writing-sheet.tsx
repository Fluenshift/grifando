// The sheet a Learner writes on, in Caderno grifado (docs/adr/0054, #406): ruled lines on the
// notebook's page, as the Writing Desk's strip has, its label above it and the count beside the
// label. Ported from Grifando src/components/writing/WritingSheet.tsx (74dbb9f). Grifando always
// stopped it at 5000 characters; here the Deploy Profile's character cap does, and a profile
// without one leaves the sheet uncapped (docs/adr/0006). The text is English (`lang="en"`);
// `variant="code"` sets it in mono for snippets.
import { cn } from "@grifando/ui/utils";
import { useId } from "react";

import { countLabel } from "../progress/series-parts";

// The sheet's count: up to its cap ("0 / 4000"), or the characters so far ("12 caracteres").
const characterCount = (length: number, maxLength: number | null) =>
  maxLength === null
    ? countLabel(length, "caractere", "caracteres")
    : `${String(length)} / ${String(maxLength)}`;

export const WritingSheet = ({
  disabled,
  label,
  maxLength,
  minHeight = "min-h-[245px]",
  onChange,
  placeholder,
  value,
  variant = "prose",
}: {
  readonly disabled?: boolean;
  readonly label: string;
  // The Deploy Profile's character cap, or null when it has none.
  readonly maxLength: number | null;
  readonly minHeight?: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  readonly value: string;
  readonly variant?: "prose" | "code";
}) => {
  const id = useId();

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label className="eyebrow" htmlFor={id}>
          {label}
        </label>
        <span aria-live="polite" className="text-ink-3 text-xs tabular-nums">
          {characterCount(value.length, maxLength)}
        </span>
      </div>
      <textarea
        aria-busy={disabled === true ? true : undefined}
        className={cn(
          "text-ink placeholder:text-ink-3 read-only:text-ink-3 mt-1 block field-sizing-content w-full resize-none border-0 bg-transparent px-0.5 outline-none focus-visible:shadow-[0_2px_0_var(--pen-blue)]",
          minHeight,
          variant === "code"
            ? "font-mono text-sm leading-[35px] [background:repeating-linear-gradient(to_bottom,transparent_0_34px,var(--ruled-line)_34px_35px)]"
            : "prose-serif text-[18px] leading-[35px] [background:repeating-linear-gradient(to_bottom,transparent_0_34px,var(--ruled-line)_34px_35px)]"
        )}
        id={id}
        lang="en"
        maxLength={maxLength ?? undefined}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        placeholder={placeholder}
        readOnly={disabled}
        spellCheck
        value={value}
      />
    </div>
  );
};
