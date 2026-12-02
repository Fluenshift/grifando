// The open notebook of Caderno grifado (docs/adr/0054, decision 2.1): two pages joined by a
// binding stitched in red thread. Below 1100 px the pages stack, left page first.
import { cn } from "@grifando/ui/utils";
import type { ComponentProps, ReactNode } from "react";

export const Spread = ({
  className,
  left,
  right,
}: {
  readonly className?: string;
  readonly left: ReactNode;
  readonly right: ReactNode;
}) => (
  <div className={cn("notebook-spread", className)}>
    {left}
    <div aria-hidden="true" className="notebook-binding" />
    {right}
  </div>
);

/** One page of the spread; the left one carries the red margin line. */
export const Page = ({
  className,
  side,
  ...props
}: ComponentProps<"section"> & { readonly side: "left" | "right" }) => (
  <section
    className={cn(
      "notebook-page",
      side === "left" ? "notebook-page-left" : "notebook-page-right",
      className
    )}
    {...props}
  />
);
