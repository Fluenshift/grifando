import type { ErrorCategory, ProgressBucket } from "@grifando/contract";
import { describe, expect, test } from "vitest";

import { recurringErrors } from "./recurrence";

// One day of 100 words with the Findings named, or a day with no Evaluation.
const day = (
  number: number,
  categories: readonly ErrorCategory[] | null
): ProgressBucket => ({
  categoryDistributions: [...new Set(categories)].map((category) => ({
    category,
    findingCount: (categories ?? []).filter((entry) => entry === category)
      .length,
  })),
  evaluatedEnglishWordCount: categories === null ? 0 : 100,
  evaluationCount: categories === null ? 0 : 1,
  findingCount: categories?.length ?? 0,
  findingRate: categories?.length ?? null,
  from: `2026-09-0${number}T00:00:00.000Z`,
  startDate: `2026-09-0${number}`,
  to: `2026-09-0${number + 1}T00:00:00.000Z`,
});

describe("recurringErrors", () => {
  test("ranks by the days a category came back, not by its Findings, and says where it is going", () => {
    expect(
      recurringErrors([
        day(1, ["Spelling", "Spelling", "Spelling", "Article"]),
        day(2, ["Article", "Preposition", "Preposition"]),
        day(3, null),
        day(4, ["Article", "Preposition"]),
        day(5, ["Article", "Clarity"]),
      ])
    ).toStrictEqual([
      { category: "Article", direction: "steady", present: 4 },
      { category: "Preposition", direction: "less", present: 2 },
      { category: "Spelling", direction: null, present: 1 },
      { category: "Clarity", direction: null, present: 1 },
    ]);
  });

  test("tells an error that is gone from one that is growing", () => {
    expect(
      recurringErrors([
        day(1, ["Spelling"]),
        day(2, ["Spelling"]),
        day(3, ["Article"]),
        day(4, ["Article"]),
      ])
    ).toStrictEqual([
      { category: "Spelling", direction: "gone", present: 2 },
      { category: "Article", direction: "more", present: 2 },
    ]);
  });

  test("claims no direction from fewer than two days on each side", () => {
    expect(
      recurringErrors([day(1, ["Spelling"]), day(2, []), day(3, ["Spelling"])])
    ).toStrictEqual([{ category: "Spelling", direction: null, present: 2 }]);
  });
});
