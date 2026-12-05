// A choice the Learner makes, its chosen option circled in pen (docs/adr/0054, decision 3.4):
// native radios inside a fieldset, so the keyboard and screen readers work as they expect.
import { cn } from "@grifando/ui/utils";
import type { ReactNode } from "react";

export interface PenChoiceOption<Value extends string> {
  readonly label: ReactNode;
  readonly value: Value;
}

export const PenChoice = <Value extends string>({
  className,
  disabled = false,
  label,
  name,
  onChange,
  options,
  value,
}: {
  readonly className?: string;
  readonly disabled?: boolean;
  readonly label: string;
  readonly name: string;
  readonly onChange: (value: Value) => void;
  readonly options: readonly PenChoiceOption<Value>[];
  readonly value: Value;
}) => (
  <fieldset
    className={cn("pen-choice flex flex-wrap items-center gap-0.5", className)}
    disabled={disabled}
  >
    <legend className="sr-only">{label}</legend>
    {options.map((option) => (
      <label
        className="text-ink-2 hover:text-ink has-checked:text-ink cursor-pointer px-3 py-1.5 text-sm has-checked:font-semibold"
        key={option.value}
      >
        <input
          checked={option.value === value}
          className="sr-only"
          name={name}
          onChange={() => onChange(option.value)}
          type="radio"
          value={option.value}
        />
        {option.label}
      </label>
    ))}
  </fieldset>
);
