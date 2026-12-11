// The teacher's tick or cross beside an Attempt (docs/adr/0054, decision 3.5): a tick in green
// pen for a right answer, a cross in red pen for a wrong one. Decorative: the words around it say
// the same to screen readers.
import { cn } from "@grifando/ui/utils";

const TICK = "M4 13 C7 15 9 18 10 20 C13 13 17 8 21 4";
const CROSS = "M5 5 C10 10 15 15 20 20 M19 4 C14 10 10 14 4 20";

export const PenTick = ({
  className,
  correct,
}: {
  readonly className?: string;
  readonly correct: boolean;
}) => (
  <svg
    aria-hidden="true"
    className={cn(
      "size-5 shrink-0",
      correct ? "text-pen-green" : "text-pen",
      className
    )}
    viewBox="0 0 24 24"
  >
    <path
      d={correct ? TICK : CROSS}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.6"
    />
  </svg>
);
