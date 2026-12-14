// The Overall Score as a teacher writes it (docs/adr/0054, decision 3.3): the number and its
// Proficiency Band in pen inside a hand-drawn loop, beside the list of bands. Screen readers read
// one sentence; the pen's marks stay out of their way.
import { PROFICIENCY_BANDS } from "@grifando/contract";
import type { ProficiencyBand } from "@grifando/contract";
import { proficiencyBandForScore } from "@grifando/core/rubric-v1";
import { cn } from "@grifando/ui/utils";

import { PROFICIENCY_BAND_WORDS } from "../../words";

const SCORES = Array.from({ length: 101 }, (_, score) => score);

/** Each band's lowest and highest score, read from the rubric itself. */
const BAND_RANGES = PROFICIENCY_BANDS.map((band) => {
  const scores = SCORES.filter(
    (score) => proficiencyBandForScore(score) === band
  );
  return { band, from: Math.min(...scores), to: Math.max(...scores) };
});

// The band's word in the loop: the pen's full size for a short word (Claro, Natural), smaller and
// on two lines at most for a long one (Compreensível, Precisa de revisão), so it stays inside the
// loop (#441).
const LONG_BAND_WORD = "max-w-[80px] text-[14px] leading-[1.05] text-balance";

const SHORT_BAND_WORD = "text-[22px] leading-none";

const BAND_WORD_SIZE: Readonly<Record<ProficiencyBand, string>> = {
  Clear: SHORT_BAND_WORD,
  "Needs revision": LONG_BAND_WORD,
  Natural: SHORT_BAND_WORD,
  Understandable: LONG_BAND_WORD,
};

export const ScoreLoop = ({
  band,
  score,
}: {
  readonly band: ProficiencyBand;
  readonly score: number;
}) => (
  <p className="text-pen relative m-0 grid size-[104px] shrink-0 -rotate-6 place-content-center text-center">
    <span className="sr-only">{`Nota ${score} de 100, faixa ${PROFICIENCY_BAND_WORDS[band]}`}</span>
    <svg
      aria-hidden="true"
      className="absolute inset-0 size-full"
      viewBox="0 0 120 120"
    >
      <path
        d="M70 9 C101 10 116 36 112 64 C108 95 80 114 52 110 C23 106 6 82 9 54 C12 27 35 9 63 11 C70 12 76 13 81 16"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="3"
      />
    </svg>
    <b aria-hidden="true" className="font-pen text-[46px] leading-[0.9]">
      {score}
    </b>
    <span
      aria-hidden="true"
      className={cn("font-pen mx-auto font-bold", BAND_WORD_SIZE[band])}
    >
      {PROFICIENCY_BAND_WORDS[band]}
    </span>
  </p>
);

export const BandList = ({
  band,
  className,
}: {
  readonly band: ProficiencyBand;
  readonly className?: string;
}) => (
  <ol
    aria-label="Faixas da nota"
    className={cn(
      "text-ink-3 grid list-none grid-cols-[repeat(2,max-content)] gap-x-[22px] gap-y-0.5 p-0 text-[12.5px]",
      className
    )}
  >
    {BAND_RANGES.map(({ band: each, from, to }) => (
      <li
        aria-current={each === band ? "true" : undefined}
        className="aria-[current=true]:text-ink aria-[current=true]:decoration-pen aria-[current=true]:font-semibold aria-[current=true]:underline aria-[current=true]:decoration-wavy aria-[current=true]:decoration-[1.5px] aria-[current=true]:underline-offset-[5px]"
        key={each}
      >
        <span className="tabular-nums">{`${from}–${to}`}</span>{" "}
        {PROFICIENCY_BAND_WORDS[each]}
      </li>
    ))}
  </ol>
);
