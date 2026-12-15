// A section of a notebook page under an eyebrow heading (docs/adr/0054): Configurações' notes on
// the key and its privacy pages share it (#473).
import { useId } from "react";
import type { ReactNode } from "react";

const HEADINGS = { 2: "h2", 3: "h3", 4: "h4" } as const;

export const EyebrowSection = ({
  children,
  level,
  title,
}: {
  readonly children: ReactNode;
  readonly level: keyof typeof HEADINGS;
  readonly title: string;
}) => {
  const headingId = useId();
  const Heading = HEADINGS[level];

  return (
    <section aria-labelledby={headingId} className="mt-6">
      <Heading className="eyebrow m-0" id={headingId}>
        {title}
      </Heading>
      <div className="text-ink-2 mt-2 max-w-[62ch] space-y-2 text-sm leading-relaxed">
        {children}
      </div>
    </section>
  );
};
