// Configurações' left page in either Deploy Profile (#407): its eyebrow, its title and the line
// that introduces it, then what the profile shows there.
import { useId } from "react";
import type { ReactNode } from "react";

import { Page } from "../../components/notebook/spread";

export const SettingsLeftPage = ({
  children,
  intro,
  title,
}: {
  readonly children: ReactNode;
  readonly intro: ReactNode;
  readonly title: string;
}) => {
  const headingId = useId();

  return (
    <Page aria-labelledby={headingId} className="min-w-0" side="left">
      <p className="eyebrow">Configurações</p>
      <h1 className="text-heading text-ink mt-1" id={headingId}>
        {title}
      </h1>
      <p className="text-ink-3 mt-1 max-w-[60ch] text-sm">{intro}</p>
      {children}
    </Page>
  );
};
