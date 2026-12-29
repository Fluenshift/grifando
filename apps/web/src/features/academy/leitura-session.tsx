// Leitura's session (docs/adr/0062, #520, #521), to be built: it answers the server's status only.
import type { NextArticle, SampleLimits } from "@grifando/contract";

export const LeituraSession = ({
  first,
  sampleLimits,
}: {
  readonly first: NextArticle;
  readonly sampleLimits: SampleLimits;
}) => <p>{`${first.status} ${sampleLimits.sampleMaxBytes}`}</p>;
