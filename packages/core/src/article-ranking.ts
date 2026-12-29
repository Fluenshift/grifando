import type { ErrorCategory } from "@grifando/contract";

export type CategoryCounts = Partial<Record<ErrorCategory, number>>;

export interface RankableArticle {
  /** Density per Error Category from the Trainer, or null while none was written. */
  readonly density: CategoryCounts | null;
  readonly id: string;
}

const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);

// RD-05: how well an Article's density fits the Learner's Findings, each category weighted by
// its share of them.
const fit = (
  density: CategoryCounts,
  findingCounts: CategoryCounts
): number => {
  const total = sum(Object.values(findingCounts));
  return total === 0
    ? 0
    : sum(
        Object.entries(findingCounts).map(
          ([category, count]) =>
            (count / total) * (density[category as ErrorCategory] ?? 0)
        )
      );
};

/** Whether an Article is dense in any category the Learner's Findings hold (RD-06). */
export const matchesFindings = (
  { density }: Pick<RankableArticle, "density">,
  findingCounts: CategoryCounts
): boolean => density !== null && fit(density, findingCounts) > 0;

/**
 * Article ids in reading order: Articles the Learner has not done come before those done, then
 * Articles with a density before those without, then the best fit first. Ties keep input order.
 */
export const rankArticles = (
  articles: readonly RankableArticle[],
  findingCounts: CategoryCounts,
  doneIds: ReadonlySet<string>
): readonly string[] =>
  articles
    .map(({ density, id }) => ({
      done: doneIds.has(id),
      id,
      score: density === null ? null : fit(density, findingCounts),
    }))
    .toSorted(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        Number(a.score === null) - Number(b.score === null) ||
        (b.score ?? 0) - (a.score ?? 0)
    )
    .map(({ id }) => id);
