// The open notebook of Caderno grifado (docs/adr/0054, decision 2.1): two pages joined by a
// binding stitched in red thread. Below 1100 px the pages stack, left page first.
import type { ComponentProps, ReactNode } from "react";

export const Spread = (_props: {
  readonly className?: string;
  readonly left: ReactNode;
  readonly right: ReactNode;
}) => null;

export const Page = (
  _props: ComponentProps<"section"> & { readonly side: "left" | "right" }
) => null;
