// What the Progress parts share: how a bucket is named, how numbers and counts read in Portuguese
// (docs/adr/0048), and the small-sample notice (PC-07).
import type { ProgressBucket, ProgressPeriod } from "@grifando/contract";

// Below this many buckets with Evaluations, a chart says nothing about a trend (PC-07).
const TREND_MINIMUM = 3;

const DAY_FORMAT = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

const SHORT_DAY_FORMAT = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export type BucketUnit = "day" | "week";

export const bucketUnit = (period: ProgressPeriod): BucketUnit =>
  period === "all" ? "week" : "day";

/** A bucket unit's Portuguese words: the noun, its plural, and its run ("dia a dia"). */
export const UNIT_WORDS: Readonly<
  Record<
    BucketUnit,
    { readonly few: string; readonly one: string; readonly other: string }
  >
> = {
  day: { few: "Poucos dias", one: "dia", other: "dias" },
  week: { few: "Poucas semanas", one: "semana", other: "semanas" },
};

const startOf = (bucket: Pick<ProgressBucket, "startDate">) =>
  new Date(`${bucket.startDate}T00:00:00.000Z`);

// A bucket's first calendar day, as the server names it: read in UTC so no time zone shifts it.
export const bucketLabel = (unit: BucketUnit, bucket: ProgressBucket) => {
  const day = DAY_FORMAT.format(startOf(bucket));
  return unit === "week" ? `Semana de ${day}` : day;
};

/** A bucket's first day without its year, as the page's dateline reads it. */
export const shortDay = (bucket: Pick<ProgressBucket, "startDate">) =>
  SHORT_DAY_FORMAT.format(startOf(bucket));

const numberFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 1,
});

/** A number as the page prints it, in Portuguese: 1,5 and 3.912. */
export const formatNumber = (value: number) => numberFormatter.format(value);

/** A Finding Rate as the charts print it; a tiny nonzero rate never reads as zero. */
export const formatRate = (value: number) =>
  value > 0 && value < 0.1 ? "<0,1" : numberFormatter.format(value);

export const countLabel = (count: number, singular: string, plural: string) =>
  `${formatNumber(count)} ${count === 1 ? singular : plural}`;

/** A Finding Rate in words; Portuguese keeps the singular below 2 ("1,5 erro"). */
export const rateLabel = (rate: number) =>
  `${formatRate(rate)} ${rate < 2 ? "erro" : "erros"} por 100 palavras`;

export const isNonEmpty = (bucket: ProgressBucket) =>
  bucket.evaluationCount > 0;

/** "5 de 31 dias com avaliações." */
export const coverageSentence = (
  nonEmpty: number,
  total: number,
  unit: BucketUnit
) =>
  `${nonEmpty} de ${countLabel(total, UNIT_WORDS[unit].one, UNIT_WORDS[unit].other)} com avaliações.`;

export const SmallSampleNotice = ({
  nonEmpty,
  unit,
}: {
  readonly nonEmpty: number;
  readonly unit: BucketUnit;
}) =>
  nonEmpty < TREND_MINIMUM ? (
    <p className="bg-paper-2 text-ink-2 mt-3 rounded-sm px-3 py-2 text-sm">
      {UNIT_WORDS[unit].few} com avaliações para ler uma tendência.
    </p>
  ) : null;
