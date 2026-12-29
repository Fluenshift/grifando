import type { ErrorCategory, ProgressBucket } from "@grifando/contract";
import { describe, expect, test } from "vitest";

import { weeklyNote } from "./weekly-note";

const day = (
  index: number,
  findings: Partial<Record<ErrorCategory, number>> | null,
  words = 100
): ProgressBucket => {
  const start = new Date(Date.UTC(2026, 8, 1 + index)).toISOString();
  const entries = Object.entries(findings ?? {}) as [ErrorCategory, number][];
  return {
    categoryDistributions: entries.map(([category, findingCount]) => ({
      category,
      findingCount,
    })),
    evaluatedEnglishWordCount: findings === null ? 0 : words,
    evaluationCount: findings === null ? 0 : 1,
    findingCount: entries.reduce((total, [, count]) => total + count, 0),
    findingRate: null,
    from: start,
    startDate: start.slice(0, 10),
    to: new Date(Date.UTC(2026, 8, 2 + index)).toISOString(),
  };
};

// Fifteen days ending today; the first is out of both weeks.
const series = (written: Readonly<Record<number, ProgressBucket>>) =>
  Array.from({ length: 15 }, (_, index) => written[index] ?? day(index, null));

describe("weeklyNote", () => {
  test("names what fell and what rose the most, by the rate and not by the count", () => {
    const note = weeklyNote(
      series({
        0: day(0, { Clarity: 50 }),
        1: day(1, { Article: 1, Preposition: 4 }),
        7: day(7, { Spelling: 1 }),
        // Twice the words: two Article Findings are the same rate as one before.
        8: day(8, { Article: 2, Preposition: 1 }, 200),
        14: day(14, { Spelling: 6 }, 200),
      })
    );

    expect(note).toStrictEqual({
      dropped: { after: 0.25, before: 2, category: "Preposition" },
      kind: "note",
      rose: { after: 1.5, before: 0.5, category: "Spelling" },
    });
  });

  test("names nothing when no rate moved", () => {
    const same = { Article: 1 };

    expect(
      weeklyNote(
        series({
          2: day(2, same),
          3: day(3, same),
          9: day(9, same),
          10: day(10, same),
        })
      )
    ).toStrictEqual({ dropped: null, kind: "note", rose: null });
  });

  test("says so with too few Evaluations in a week instead of guessing", () => {
    expect(
      weeklyNote(
        series({ 9: day(9, { Article: 1 }), 10: day(10, {}), 3: day(3, {}) })
      )
    ).toStrictEqual({ kind: "few", thisWeek: 2, weekBefore: 1 });
  });
});
