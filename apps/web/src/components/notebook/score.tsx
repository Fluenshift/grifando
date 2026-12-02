// The Overall Score as a teacher writes it (docs/adr/0054, decision 3.3): the number and its
// Proficiency Band in pen inside a hand-drawn loop, beside the list of bands.
import type { ProficiencyBand } from "@grifando/contract";

export const ScoreLoop = (_props: {
  readonly band: ProficiencyBand;
  readonly score: number;
}) => null;

export const BandList = (_props: {
  readonly band: ProficiencyBand;
  readonly className?: string;
}) => null;
