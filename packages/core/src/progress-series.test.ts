import type { ErrorCategory } from "@grifando/contract";
import { DateTime } from "effect";
import { describe, expect, it } from "vitest";

import { progressByKind, progressSeries } from "./progress-series";
import type { SeriesEvaluation } from "./progress-series";

const evaluatedAt = (
  instant: string,
  categories: readonly ErrorCategory[] = [],
  evaluatedEnglishWordCount = 100
): SeriesEvaluation => ({
  evaluatedAt: instant,
  evaluatedEnglishWordCount,
  findings: categories.map((category) => ({ category })),
});

// Where each bucket starts and ends, and how many Evaluations it holds.
const spans = (series: ReturnType<typeof progressSeries>) =>
  series.map(({ evaluationCount, from, startDate, to }) => ({
    evaluationCount,
    from,
    startDate,
    to,
  }));

const NOW = new Date("2026-09-08T12:00:00.000Z");
const EMPTY = {
  categoryDistributions: [],
  evaluatedEnglishWordCount: 0,
  evaluationCount: 0,
  findingCount: 0,
  findingRate: null,
};

describe("Progress Series", () => {
  it("buckets a 7-day period by UTC calendar day without a time zone, from the partial day it starts in to today", () => {
    const series = progressSeries(
      [
        evaluatedAt("2026-09-01T12:00:00.000Z", ["Article"]),
        evaluatedAt("2026-09-07T23:59:59.999Z"),
        evaluatedAt("2026-09-08T12:00:00.000Z", ["Spelling", "Spelling"]),
      ],
      { now: NOW, period: "7-days" }
    );

    expect(series.map(({ startDate }) => startDate)).toStrictEqual([
      "2026-09-01",
      "2026-09-02",
      "2026-09-03",
      "2026-09-04",
      "2026-09-05",
      "2026-09-06",
      "2026-09-07",
      "2026-09-08",
    ]);
    expect(series[0]).toStrictEqual({
      categoryDistributions: [{ category: "Article", findingCount: 1 }],
      evaluatedEnglishWordCount: 100,
      evaluationCount: 1,
      findingCount: 1,
      findingRate: 1,
      from: "2026-09-01T00:00:00.000Z",
      startDate: "2026-09-01",
      to: "2026-09-02T00:00:00.000Z",
    });
    expect(series[1]).toStrictEqual({
      ...EMPTY,
      from: "2026-09-02T00:00:00.000Z",
      startDate: "2026-09-02",
      to: "2026-09-03T00:00:00.000Z",
    });
    expect(series[6]).toStrictEqual({
      categoryDistributions: [],
      evaluatedEnglishWordCount: 100,
      evaluationCount: 1,
      findingCount: 0,
      findingRate: 0,
      from: "2026-09-07T00:00:00.000Z",
      startDate: "2026-09-07",
      to: "2026-09-08T00:00:00.000Z",
    });
    expect(series[7]).toStrictEqual({
      categoryDistributions: [{ category: "Spelling", findingCount: 2 }],
      evaluatedEnglishWordCount: 100,
      evaluationCount: 1,
      findingCount: 2,
      findingRate: 2,
      from: "2026-09-08T00:00:00.000Z",
      startDate: "2026-09-08",
      to: "2026-09-09T00:00:00.000Z",
    });
  });

  it("places each Evaluation in the calendar day of the time zone it is given, so a day spans UTC midnight", () => {
    const series = progressSeries(
      [
        evaluatedAt("2026-09-07T02:30:00.000Z"),
        evaluatedAt("2026-09-07T03:30:00.000Z"),
      ],
      {
        now: NOW,
        period: "7-days",
        timeZone: DateTime.zoneMakeNamedUnsafe("America/Sao_Paulo"),
      }
    );

    expect(spans(series).slice(-3)).toStrictEqual([
      {
        evaluationCount: 1,
        from: "2026-09-06T03:00:00.000Z",
        startDate: "2026-09-06",
        to: "2026-09-07T03:00:00.000Z",
      },
      {
        evaluationCount: 1,
        from: "2026-09-07T03:00:00.000Z",
        startDate: "2026-09-07",
        to: "2026-09-08T03:00:00.000Z",
      },
      {
        evaluationCount: 0,
        from: "2026-09-08T03:00:00.000Z",
        startDate: "2026-09-08",
        to: "2026-09-09T03:00:00.000Z",
      },
    ]);
  });

  it("starts each day at its first instant when daylight saving time skips midnight", () => {
    // In São Paulo, 2018-11-04 began at 01:00, and the days after it at midnight again.
    const series = progressSeries([evaluatedAt("2018-11-04T03:30:00.000Z")], {
      now: new Date("2018-11-06T15:00:00.000Z"),
      period: "7-days",
      timeZone: DateTime.zoneMakeNamedUnsafe("America/Sao_Paulo"),
    });

    expect(spans(series).slice(4)).toStrictEqual([
      {
        evaluationCount: 0,
        from: "2018-11-03T03:00:00.000Z",
        startDate: "2018-11-03",
        to: "2018-11-04T03:00:00.000Z",
      },
      {
        evaluationCount: 1,
        from: "2018-11-04T03:00:00.000Z",
        startDate: "2018-11-04",
        to: "2018-11-05T02:00:00.000Z",
      },
      {
        evaluationCount: 0,
        from: "2018-11-05T02:00:00.000Z",
        startDate: "2018-11-05",
        to: "2018-11-06T02:00:00.000Z",
      },
      {
        evaluationCount: 0,
        from: "2018-11-06T02:00:00.000Z",
        startDate: "2018-11-06",
        to: "2018-11-07T02:00:00.000Z",
      },
    ]);
  });

  it("buckets all history by ISO week from Monday, from the first Evaluation's week to this week", () => {
    // A Sunday afternoon in UTC is already Monday in Tokyo.
    const evaluations = [
      evaluatedAt("2026-08-30T15:30:00.000Z"),
      evaluatedAt("2026-08-31T00:30:00.000Z"),
    ];

    const utc = progressSeries(evaluations, { now: NOW, period: "all" });
    const tokyo = progressSeries(evaluations, {
      now: NOW,
      period: "all",
      timeZone: DateTime.zoneMakeNamedUnsafe("Asia/Tokyo"),
    });

    expect(spans(utc)).toStrictEqual([
      {
        evaluationCount: 1,
        from: "2026-08-24T00:00:00.000Z",
        startDate: "2026-08-24",
        to: "2026-08-31T00:00:00.000Z",
      },
      {
        evaluationCount: 1,
        from: "2026-08-31T00:00:00.000Z",
        startDate: "2026-08-31",
        to: "2026-09-07T00:00:00.000Z",
      },
      {
        evaluationCount: 0,
        from: "2026-09-07T00:00:00.000Z",
        startDate: "2026-09-07",
        to: "2026-09-14T00:00:00.000Z",
      },
    ]);
    expect(spans(tokyo)).toStrictEqual([
      {
        evaluationCount: 2,
        from: "2026-08-30T15:00:00.000Z",
        startDate: "2026-08-31",
        to: "2026-09-06T15:00:00.000Z",
      },
      {
        evaluationCount: 0,
        from: "2026-09-06T15:00:00.000Z",
        startDate: "2026-09-07",
        to: "2026-09-13T15:00:00.000Z",
      },
    ]);
  });

  it("runs all history to the week of an Evaluation dated after now, which all history counts", () => {
    const series = progressSeries(
      [
        evaluatedAt("2026-09-01T12:00:00.000Z"),
        evaluatedAt("2026-09-15T12:00:00.000Z"),
      ],
      { now: NOW, period: "all" }
    );

    expect(spans(series)).toStrictEqual([
      {
        evaluationCount: 1,
        from: "2026-08-31T00:00:00.000Z",
        startDate: "2026-08-31",
        to: "2026-09-07T00:00:00.000Z",
      },
      {
        evaluationCount: 0,
        from: "2026-09-07T00:00:00.000Z",
        startDate: "2026-09-07",
        to: "2026-09-14T00:00:00.000Z",
      },
      {
        evaluationCount: 1,
        from: "2026-09-14T00:00:00.000Z",
        startDate: "2026-09-14",
        to: "2026-09-21T00:00:00.000Z",
      },
    ]);
  });

  it("returns every bucket of a period without Evaluations empty, and no bucket for all history without one", () => {
    const month = progressSeries([], { now: NOW, period: "30-days" });

    expect(month).toHaveLength(31);
    expect(month.filter((bucket) => bucket.findingRate !== null)).toStrictEqual(
      []
    );
    expect(progressSeries([], { now: NOW, period: "all" })).toStrictEqual([]);
  });

  it("counts a bucket's Findings per Error Category, most first, then by category", () => {
    const series = progressSeries(
      [
        evaluatedAt(
          "2026-09-08T08:00:00.000Z",
          ["Spelling", "Article", "Clarity"],
          200
        ),
        evaluatedAt("2026-09-08T09:00:00.000Z", ["Article", "Spelling"], 50),
      ],
      { now: NOW, period: "7-days" }
    );

    expect(series.at(-1)).toMatchObject({
      categoryDistributions: [
        { category: "Article", findingCount: 2 },
        { category: "Spelling", findingCount: 2 },
        { category: "Clarity", findingCount: 1 },
      ],
      evaluatedEnglishWordCount: 250,
      evaluationCount: 2,
      findingCount: 5,
      findingRate: 2,
    });
  });
});

describe("progressByKind (PC-08)", () => {
  it("lists every Text Kind, with no Finding Rate for one without Evaluations", () => {
    expect(
      progressByKind([
        {
          ...evaluatedAt("2026-09-08T00:00:00.000Z", ["Spelling"], 50),
          textKind: "issue",
        },
        {
          ...evaluatedAt(
            "2026-09-08T01:00:00.000Z",
            ["Spelling", "Article"],
            50
          ),
          textKind: "issue",
        },
      ])
    ).toStrictEqual([
      {
        evaluatedEnglishWordCount: 0,
        evaluationCount: 0,
        findingCount: 0,
        findingRate: null,
        textKind: "prompt",
      },
      {
        evaluatedEnglishWordCount: 100,
        evaluationCount: 2,
        findingCount: 3,
        findingRate: 3,
        textKind: "issue",
      },
      {
        evaluatedEnglishWordCount: 0,
        evaluationCount: 0,
        findingCount: 0,
        findingRate: null,
        textKind: "pull-request",
      },
      {
        evaluatedEnglishWordCount: 0,
        evaluationCount: 0,
        findingCount: 0,
        findingRate: null,
        textKind: "other",
      },
    ]);
  });
});
