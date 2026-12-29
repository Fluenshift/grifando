// Falar (docs/adr/0063, #499), to be built.
import type { SampleLimits } from "@grifando/contract";

export const SpeakingPractice = ({
  sampleLimits,
}: {
  readonly sampleLimits: SampleLimits;
}) => <p>{sampleLimits.sampleMaxBytes}</p>;
