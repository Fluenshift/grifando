import { rm } from "node:fs/promises";

import type {
  ProgressEvidenceSelection,
  TextKind,
  WritingSampleOrigin,
} from "@grifando/contract";
import { CURRENT_RUBRIC_VERSION } from "@grifando/core/rubric-v1";
import type { Database } from "@grifando/db";
import { DateTime, Effect, pipe } from "effect";
import { afterEach, describe, expect, it } from "vitest";

import {
  deleteEvaluation,
  persistEvaluation,
} from "../history/learning-history";
import type {
  Evaluation,
  EvaluationFinding,
} from "../history/learning-history";
import type { CurrentLearner } from "../learner-identity";
import { makeTemporaryDatabase } from "../test/database";
import { getProgressEvidence, getProgressSummary } from "./progress-insights";

const directories: string[] = [];

afterEach(async () => {
  await Promise.all(
    directories
      .splice(0)
      .map((directory) => rm(directory, { force: true, recursive: true }))
  );
});

const evaluation = (
  id: string,
  evaluatedAt: string,
  rubricVersion = CURRENT_RUBRIC_VERSION
): Evaluation => ({
  band: "Clear",
  correctedText: "The command fails.",
  evaluatedAt,
  evaluatedEnglishWordCount: 100,
  findings: [
    {
      byteEnd: 11,
      byteStart: 4,
      category: "Verb form/tense",
      correction: "command",
      explanation: "The verb form needs agreement.",
      originalText: "command",
      severity: "Minor",
    },
    {
      byteEnd: 17,
      byteStart: 12,
      category: "Verb form/tense",
      correction: "fails",
      explanation: "The singular subject needs a singular verb.",
      originalText: "fails",
      severity: "Minor",
    },
  ],
  id,
  model: "test-model",
  originalText: "The command fails.",
  provider: "test",
  rubricVersion,
  score: 70,
  suggestions: [
    {
      alternative: "Run it.",
      byteEnd: 3,
      byteStart: 0,
      explanation: "Tone depends on context.",
      originalText: "The",
    },
  ],
  summary: `${id} summary`,
  textKind: "other",
});

const retain = (value: Evaluation) =>
  persistEvaluation({
    contentHash: `${value.id}-hash`,
    evaluation: value,
    latencyMilliseconds: 1,
    submittedAt: value.evaluatedAt,
  });

describe("Progress Insights", () => {
  it("treats all as every retained Evaluation despite clock rollback", async () => {
    const database = await makeTemporaryDatabase();
    directories.push(database.directory);
    const now = new Date("2026-09-08T12:00:00.000Z");

    const result = await Effect.runPromise(
      Effect.gen(function* () {
        yield* retain(evaluation("future", "2026-09-09T12:00:00.000Z"));
        return {
          all: yield* getProgressSummary({ period: "all" }, now),
          rolling: yield* getProgressSummary({ period: "30-days" }, now),
        };
      }).pipe(Effect.provide(database.layer))
    );

    expect(result.all.evaluationCount).toBe(1);
    expect(result.rolling.evaluationCount).toBe(0);
  });

  it("segments exact period evidence by Rubric Version", async () => {
    const database = await makeTemporaryDatabase();
    directories.push(database.directory);
    const now = new Date("2026-09-08T12:00:00.000Z");

    const summary = await Effect.runPromise(
      Effect.gen(function* () {
        yield* retain(evaluation("current", "2026-09-07T12:00:00.000Z"));
        yield* retain(evaluation("older", "2026-08-20T12:00:00.000Z"));
        yield* retain(
          evaluation("incompatible", "2026-09-06T12:00:00.000Z", "2")
        );
        yield* retain(evaluation("future", "2026-09-09T12:00:00.000Z"));
        return yield* getProgressSummary({ period: "7-days" }, now);
      }).pipe(Effect.provide(database.layer))
    );

    expect(summary).toMatchObject({
      evaluatedEnglishWordCount: 100,
      evaluationCount: 1,
      findingCount: 2,
      findingRate: 2,
      incompatibleSegments: [{ evaluationCount: 1, rubricVersion: "2" }],
      period: "7-days",
      rubricVersion: CURRENT_RUBRIC_VERSION,
    });
    expect(summary.categoryRecurrences).toEqual([
      {
        category: "Verb form/tense",
        evaluationCount: 1,
        recurrencePercentage: 100,
      },
    ]);
  });

  it("labels evidence with the provisional Rubric Version it reads", async () => {
    const database = await makeTemporaryDatabase();
    directories.push(database.directory);
    const evidence = await Effect.runPromise(
      getProgressEvidence(
        { period: "all", selection: { kind: "average-score" } },
        new Date("2026-09-08T12:00:00.000Z")
      ).pipe(Effect.provide(database.layer))
    );

    expect(evidence.rubricVersion).toBe("2-provisional");
  });

  it("traces every selected Finding while counting each Evaluation once", async () => {
    const database = await makeTemporaryDatabase();
    directories.push(database.directory);
    const now = new Date("2026-09-08T12:00:00.000Z");

    const evidence = await Effect.runPromise(
      Effect.gen(function* () {
        yield* retain(evaluation("source", "2026-09-07T12:00:00.000Z"));
        return yield* getProgressEvidence(
          {
            period: "30-days",
            selection: { category: "Verb form/tense", kind: "category" },
          },
          now
        );
      }).pipe(Effect.provide(database.layer))
    );

    expect(evidence.evaluations.map(({ id }) => id)).toEqual(["source"]);
    expect(evidence.findings.map(({ findingIndex }) => findingIndex)).toEqual([
      0, 1,
    ]);
    expect(JSON.stringify(evidence)).not.toContain("Tone depends on context");
  });

  it("traces correction, Finding Rate, and average-score source evidence", async () => {
    const database = await makeTemporaryDatabase();
    directories.push(database.directory);
    const now = new Date("2026-09-08T12:00:00.000Z");

    const evidence = await Effect.runPromise(
      Effect.gen(function* () {
        yield* retain(evaluation("source", "2026-09-07T12:00:00.000Z"));
        const correction = yield* getProgressEvidence(
          {
            period: "all",
            selection: {
              correction: "fails",
              kind: "correction",
              originalText: "fails",
            },
          },
          now
        );
        const findingRate = yield* getProgressEvidence(
          {
            period: "all",
            selection: { kind: "finding-rate" },
          },
          now
        );
        const averageScore = yield* getProgressEvidence(
          {
            period: "all",
            selection: { kind: "average-score" },
          },
          now
        );
        return { averageScore, correction, findingRate };
      }).pipe(Effect.provide(database.layer))
    );

    expect(evidence.correction).toMatchObject({
      evaluations: [{ id: "source" }],
      findings: [{ correction: "fails", evaluationId: "source" }],
    });
    expect(evidence.findingRate).toMatchObject({
      evaluations: [{ id: "source" }],
      findings: [{ evaluationId: "source" }, { evaluationId: "source" }],
    });
    expect(evidence.averageScore).toMatchObject({
      evaluations: [{ id: "source" }],
      findings: [],
    });
  });

  it("returns exact category recurrence ratios for the browser to format", async () => {
    const database = await makeTemporaryDatabase();
    directories.push(database.directory);
    const now = new Date("2026-09-08T12:00:00.000Z");

    const summary = await Effect.runPromise(
      Effect.gen(function* () {
        yield* retain(evaluation("with-finding", "2026-09-07T12:00:00.000Z"));
        yield* retain({
          ...evaluation("without-1", "2026-09-06T12:00:00.000Z"),
          findings: [],
        });
        yield* retain({
          ...evaluation("without-2", "2026-09-05T12:00:00.000Z"),
          findings: [],
        });
        return yield* getProgressSummary({ period: "30-days" }, now);
      }).pipe(Effect.provide(database.layer))
    );

    expect(summary.categoryRecurrences[0]?.recurrencePercentage).toBe(
      (1 / 3) * 100
    );
  });

  it("recomputes every aggregate from retained rows after deletion", async () => {
    const database = await makeTemporaryDatabase();
    directories.push(database.directory);
    const now = new Date("2026-09-08T12:00:00.000Z");

    const result = await Effect.runPromise(
      Effect.gen(function* () {
        yield* retain(evaluation("keep", "2026-09-07T12:00:00.000Z"));
        yield* retain(evaluation("remove", "2026-09-06T12:00:00.000Z"));
        const before = yield* getProgressSummary({ period: "30-days" }, now);
        yield* deleteEvaluation("remove");
        const after = yield* getProgressSummary({ period: "30-days" }, now);
        return { after, before };
      }).pipe(Effect.provide(database.layer))
    );

    expect(result.before).toMatchObject({
      averageBand: "Clear",
      averageScore: 70,
      categoryDistributions: [{ category: "Verb form/tense", findingCount: 4 }],
      categoryRecurrences: [
        {
          category: "Verb form/tense",
          evaluationCount: 2,
          recurrencePercentage: 100,
        },
      ],
      evaluatedEnglishWordCount: 200,
      evaluationCount: 2,
      findingCount: 4,
      findingRate: 2,
      recurringCorrections: [
        {
          correction: "command",
          occurrenceCount: 2,
          originalText: "command",
        },
        {
          correction: "fails",
          occurrenceCount: 2,
          originalText: "fails",
        },
      ],
    });
    expect(result.after).toMatchObject({
      evaluatedEnglishWordCount: 100,
      evaluationCount: 1,
      findingCount: 2,
      findingRate: 2,
      recurringCorrections: [],
    });
  });
});

const MOMENT = "2026-09-07T12:00:00.000Z";
const DAY = 24 * 60 * 60 * 1000;

const findingOf = (
  category: EvaluationFinding["category"],
  originalText: string,
  correction: string
): EvaluationFinding => ({
  byteEnd: 1,
  byteStart: 0,
  category,
  correction,
  explanation: "Characterized.",
  originalText,
  severity: "Minor",
});

const retainedEvaluation = (
  id: string,
  evaluatedAt: string,
  options: {
    readonly findings?: readonly EvaluationFinding[];
    readonly rubricVersion?: string;
    readonly score?: number;
    readonly textKind?: TextKind;
  } = {}
): Evaluation => ({
  band: "Clear",
  correctedText: "Text.",
  evaluatedAt,
  evaluatedEnglishWordCount: 100,
  findings: options.findings ?? [],
  id,
  model: "test-model",
  originalText: "Text.",
  provider: "test",
  rubricVersion: options.rubricVersion ?? CURRENT_RUBRIC_VERSION,
  score: options.score ?? 70,
  suggestions: [],
  summary: `${id} summary`,
  textKind: options.textKind ?? "other",
});

// Retains each Evaluation with the origin of its Writing Sample, in order, then reads what
// Progress makes of them.
const afterRetainingWithOrigins = async <A, E>(
  retained: readonly (readonly [Evaluation, WritingSampleOrigin])[],
  read: Effect.Effect<A, E, Database | CurrentLearner>
) => {
  const database = await makeTemporaryDatabase();
  directories.push(database.directory);
  return Effect.runPromise(
    Effect.gen(function* () {
      for (const [value, origin] of retained) {
        yield* persistEvaluation({
          contentHash: `${value.id}-hash`,
          evaluation: value,
          latencyMilliseconds: 1,
          origin,
          submittedAt: value.evaluatedAt,
        });
      }
      return yield* read;
    }).pipe(Effect.provide(database.layer))
  );
};

// Retains the Evaluations of work in order, then reads what Progress makes of them.
const afterRetaining = <A, E>(
  retained: readonly Evaluation[],
  read: Effect.Effect<A, E, Database | CurrentLearner>
) =>
  afterRetainingWithOrigins(
    retained.map((value) => [value, "work"] as const),
    read
  );

describe("Progress Insights by Text Kind (TK-07)", () => {
  it("lists every Text Kind in byKind while the filter narrows the rest of the summary (PC-08)", async () => {
    const summary = await afterRetainingWithOrigins(
      [
        [
          retainedEvaluation("pull-request", MOMENT, {
            findings: [findingOf("Article", "a apple", "an apple")],
            textKind: "pull-request",
          }),
          "work",
        ],
        [
          retainedEvaluation("issue-1", MOMENT, {
            findings: [
              findingOf("Spelling", "tset", "test"),
              findingOf("Article", "a issue", "an issue"),
            ],
            textKind: "issue",
          }),
          "work",
        ],
        [retainedEvaluation("issue-2", MOMENT, { textKind: "issue" }), "work"],
        [
          retainedEvaluation("older-issue", MOMENT, {
            findings: [findingOf("Spelling", "teh", "the")],
            rubricVersion: "0",
            textKind: "issue",
          }),
          "work",
        ],
        [
          retainedEvaluation("practice", MOMENT, {
            findings: [findingOf("Spelling", "teh", "the")],
          }),
          "practice",
        ],
      ],
      getProgressSummary({ period: "all", textKind: "pull-request" })
    );

    expect(summary.evaluationCount).toBe(1);
    expect(summary.byKind).toStrictEqual([
      {
        evaluatedEnglishWordCount: 0,
        evaluationCount: 0,
        findingCount: 0,
        findingRate: null,
        textKind: "prompt",
      },
      {
        evaluatedEnglishWordCount: 200,
        evaluationCount: 2,
        findingCount: 2,
        findingRate: 1,
        textKind: "issue",
      },
      {
        evaluatedEnglishWordCount: 100,
        evaluationCount: 1,
        findingCount: 1,
        findingRate: 1,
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

  it("reads only the Text Kind it is given, in the summary and its evidence, and every kind without one", async () => {
    const read = await afterRetainingWithOrigins(
      [
        [
          retainedEvaluation("pull-request", MOMENT, {
            findings: [findingOf("Article", "a apple", "an apple")],
            textKind: "pull-request",
          }),
          "work",
        ],
        [
          retainedEvaluation("issue", MOMENT, {
            findings: [
              findingOf("Spelling", "tset", "test"),
              findingOf("Article", "a issue", "an issue"),
            ],
            textKind: "issue",
          }),
          "work",
        ],
        [
          retainedEvaluation("practice", MOMENT, {
            findings: [findingOf("Spelling", "teh", "the")],
          }),
          "practice",
        ],
      ],
      Effect.all({
        categoryEvidence: getProgressEvidence({
          period: "all",
          selection: { category: "Article", kind: "category" },
          textKind: "pull-request",
        }),
        filtered: getProgressSummary({
          period: "all",
          textKind: "pull-request",
        }),
        rateEvidence: getProgressEvidence({
          period: "all",
          selection: { kind: "finding-rate" },
          textKind: "pull-request",
        }),
        unfiltered: getProgressSummary({ period: "all" }),
      })
    );

    expect(read.filtered).toMatchObject({
      categoryDistributions: [{ category: "Article", findingCount: 1 }],
      evaluationCount: 1,
      findingCount: 1,
    });
    expect(read.rateEvidence.evaluations.map(({ id }) => id)).toStrictEqual([
      "pull-request",
    ]);
    expect(
      read.categoryEvidence.findings.map(({ evaluationId }) => evaluationId)
    ).toStrictEqual(["pull-request"]);
    expect(read.unfiltered).toMatchObject({
      evaluationCount: 2,
      findingCount: 3,
    });
  });

  it("filters an incompatible Rubric Version's segment too, which stays apart (FR-22)", async () => {
    const summary = await afterRetaining(
      [
        retainedEvaluation("current", MOMENT, { textKind: "pull-request" }),
        retainedEvaluation("older-pull-request", MOMENT, {
          rubricVersion: "0",
          textKind: "pull-request",
        }),
        retainedEvaluation("older-issue", MOMENT, {
          rubricVersion: "0",
          textKind: "issue",
        }),
      ],
      getProgressSummary({ period: "all", textKind: "pull-request" })
    );

    expect(summary.evaluationCount).toBe(1);
    expect(summary.incompatibleSegments).toMatchObject([
      { evaluationCount: 1, rubricVersion: "0" },
    ]);
  });
});

describe("Evidence of a Progress Series bucket (PC-05)", () => {
  const now = new Date("2026-09-08T12:00:00.000Z");
  const saoPaulo = DateTime.zoneMakeNamedUnsafe("America/Sao_Paulo");

  it("opens exactly the Evaluations of a day bucket that spans midnight in UTC, beside the Text Kind filter and the current Rubric Version", async () => {
    const read = await afterRetaining(
      [
        // 23:30 on 6 September in São Paulo, already 7 September in UTC.
        retainedEvaluation("late-evening", "2026-09-07T02:30:00.000Z", {
          findings: [findingOf("Article", "a apple", "an apple")],
        }),
        retainedEvaluation("same-day-issue", "2026-09-06T15:00:00.000Z", {
          textKind: "issue",
        }),
        retainedEvaluation("morning", "2026-09-07T12:00:00.000Z"),
        retainedEvaluation("older-version", "2026-09-06T15:00:00.000Z", {
          rubricVersion: "0",
        }),
        // The first instant of the next day: outside [from, to).
        retainedEvaluation("next-midnight", "2026-09-07T03:00:00.000Z"),
      ],
      Effect.gen(function* () {
        const { series } = yield* getProgressSummary(
          { period: "30-days", timeZone: saoPaulo },
          now
        );
        const day = series.find(({ startDate }) => startDate === "2026-09-06");
        const selection = {
          from: day?.from ?? "",
          kind: "bucket" as const,
          to: day?.to ?? "",
        };
        return {
          day: yield* getProgressEvidence(
            { period: "30-days", selection },
            now
          ),
          issues: yield* getProgressEvidence(
            { period: "30-days", selection, textKind: "issue" },
            now
          ),
        };
      })
    );

    expect(read.day.evaluations.map(({ id }) => id).toSorted()).toStrictEqual([
      "late-evening",
      "same-day-issue",
    ]);
    expect(
      read.day.findings.map(({ evaluationId }) => evaluationId)
    ).toStrictEqual(["late-evening"]);
    expect(read.issues.evaluations.map(({ id }) => id)).toStrictEqual([
      "same-day-issue",
    ]);
  });

  it("answers a bucket with no Evaluations with nothing", async () => {
    const read = await afterRetaining(
      [retainedEvaluation("morning", "2026-09-07T12:00:00.000Z")],
      getProgressEvidence(
        {
          period: "30-days",
          selection: {
            from: "2026-09-01T03:00:00.000Z",
            kind: "bucket",
            to: "2026-09-02T03:00:00.000Z",
          },
        },
        now
      )
    );

    expect(read.evaluations).toStrictEqual([]);
    expect(read.findings).toStrictEqual([]);
  });
});

describe("Progress Series (PC-01 to PC-04)", () => {
  const now = new Date("2026-09-08T12:00:00.000Z");

  it("buckets a 30-day period by calendar day in the time zone it is given, each empty day without a Finding Rate", async () => {
    const read = await afterRetaining(
      [
        // 23:30 on 6 September in São Paulo, already 7 September in UTC.
        retainedEvaluation("late-evening", "2026-09-07T02:30:00.000Z", {
          findings: [findingOf("Article", "a apple", "an apple")],
        }),
        retainedEvaluation("morning", "2026-09-07T12:00:00.000Z"),
      ],
      Effect.all({
        saoPaulo: getProgressSummary(
          {
            period: "30-days",
            timeZone: DateTime.zoneMakeNamedUnsafe("America/Sao_Paulo"),
          },
          now
        ),
        utc: getProgressSummary({ period: "30-days" }, now),
      })
    );

    expect(read.saoPaulo.series).toHaveLength(31);
    expect(read.saoPaulo.series.slice(-3)).toStrictEqual([
      {
        categoryDistributions: [{ category: "Article", findingCount: 1 }],
        evaluatedEnglishWordCount: 100,
        evaluationCount: 1,
        findingCount: 1,
        findingRate: 1,
        from: "2026-09-06T03:00:00.000Z",
        startDate: "2026-09-06",
        to: "2026-09-07T03:00:00.000Z",
      },
      {
        categoryDistributions: [],
        evaluatedEnglishWordCount: 100,
        evaluationCount: 1,
        findingCount: 0,
        findingRate: 0,
        from: "2026-09-07T03:00:00.000Z",
        startDate: "2026-09-07",
        to: "2026-09-08T03:00:00.000Z",
      },
      {
        categoryDistributions: [],
        evaluatedEnglishWordCount: 0,
        evaluationCount: 0,
        findingCount: 0,
        findingRate: null,
        from: "2026-09-08T03:00:00.000Z",
        startDate: "2026-09-08",
        to: "2026-09-09T03:00:00.000Z",
      },
    ]);
    expect(read.utc.series.at(-2)).toMatchObject({
      evaluationCount: 2,
      findingCount: 1,
      startDate: "2026-09-07",
    });
  });

  it("counts only the current Rubric Version, and gives an incompatible segment no series (FR-22)", async () => {
    const summary = await afterRetaining(
      [
        retainedEvaluation("current", MOMENT),
        retainedEvaluation("older", MOMENT, { rubricVersion: "0" }),
      ],
      getProgressSummary({ period: "7-days" }, now)
    );

    expect(
      summary.series.map(({ evaluationCount }) => evaluationCount)
    ).toStrictEqual([0, 0, 0, 0, 0, 0, 1, 0]);
    expect(summary.incompatibleSegments[0]).not.toHaveProperty("series");
  });

  it("counts only the Text Kind it is given (TK-07)", async () => {
    const summary = await afterRetaining(
      [
        retainedEvaluation("pull-request", MOMENT, {
          textKind: "pull-request",
        }),
        retainedEvaluation("issue", MOMENT, { textKind: "issue" }),
      ],
      getProgressSummary({ period: "all", textKind: "pull-request" }, now)
    );

    expect(
      summary.series.map(({ evaluationCount, startDate }) => ({
        evaluationCount,
        startDate,
      }))
    ).toStrictEqual([{ evaluationCount: 1, startDate: "2026-09-07" }]);
  });
});

describe("Progress Insights guards", () => {
  it("rounds the average score to one decimal place", async () => {
    const summary = await afterRetaining(
      [
        retainedEvaluation("a", MOMENT, { score: 70 }),
        retainedEvaluation("b", MOMENT, { score: 71 }),
        retainedEvaluation("c", MOMENT, { score: 71 }),
      ],
      getProgressSummary({ period: "all" })
    );

    expect(summary.averageScore).toBe(70.7);
    expect(summary.averageBand).toBe("Clear");
  });

  it("keeps the first millisecond of a 7-day or 30-day period and nothing before it or after now", async () => {
    const now = new Date("2026-09-30T12:00:00.000Z");
    const ago = (milliseconds: number) =>
      new Date(now.getTime() - milliseconds).toISOString();
    const counts = await afterRetaining(
      [
        retainedEvaluation("week-start", ago(7 * DAY)),
        retainedEvaluation("before-week", ago(7 * DAY + 1)),
        retainedEvaluation("month-start", ago(30 * DAY)),
        retainedEvaluation("before-month", ago(30 * DAY + 1)),
        retainedEvaluation("now", ago(0)),
        retainedEvaluation("future", ago(-1)),
      ],
      Effect.all([
        getProgressSummary({ period: "7-days" }, now),
        getProgressSummary({ period: "30-days" }, now),
      ])
    );

    expect(counts.map(({ evaluationCount }) => evaluationCount)).toEqual([
      2, 4,
    ]);
  });

  it("evidences Finding Rate and the average score with every retained Evaluation, even one without Findings", async () => {
    const [rate, average] = await afterRetaining(
      [
        retainedEvaluation("clean", MOMENT),
        retainedEvaluation("flawed", MOMENT, {
          findings: [findingOf("Spelling", "teh", "the")],
        }),
      ],
      Effect.all([
        getProgressEvidence({
          period: "all",
          selection: { kind: "finding-rate" },
        }),
        getProgressEvidence({
          period: "all",
          selection: { kind: "average-score" },
        }),
      ])
    );

    expect(rate.evaluations.map(({ id }) => id)).toEqual(["flawed", "clean"]);
    expect(rate.findings.map(({ evaluationId }) => evaluationId)).toEqual([
      "flawed",
    ]);
    expect(average.evaluations.map(({ id }) => id)).toEqual([
      "flawed",
      "clean",
    ]);
    expect(average.findings).toEqual([]);
  });

  it("orders distributions and recurrences by count, then category, and recurring Corrections by occurrences, original text and Correction", async () => {
    const summary = await afterRetaining(
      [
        retainedEvaluation("first", MOMENT, {
          findings: [
            findingOf("Article", "a", "an"),
            findingOf("Article", "a", "an"),
            findingOf("Spelling", "teh", "the"),
            findingOf("Spelling", "teh", "the"),
            findingOf("Preposition", "in", "on"),
            findingOf("Preposition", "in", "at"),
            findingOf("Other", "x", "y"),
          ],
        }),
        retainedEvaluation("second", MOMENT, {
          findings: [
            findingOf("Spelling", "teh", "the"),
            findingOf("Article", "a", "an"),
            findingOf("Preposition", "in", "on"),
            findingOf("Preposition", "in", "at"),
            findingOf("Other", "x", "y"),
            findingOf("Clarity", "it", "this"),
          ],
        }),
      ],
      getProgressSummary({ period: "all" })
    );

    expect(summary.categoryDistributions).toEqual([
      { category: "Preposition", findingCount: 4 },
      { category: "Article", findingCount: 3 },
      { category: "Spelling", findingCount: 3 },
      { category: "Other", findingCount: 2 },
      { category: "Clarity", findingCount: 1 },
    ]);
    expect(summary.categoryRecurrences.map(({ category }) => category)).toEqual(
      ["Article", "Other", "Preposition", "Spelling", "Clarity"]
    );
    expect(summary.recurringCorrections).toEqual([
      { correction: "an", occurrenceCount: 3, originalText: "a" },
      { correction: "the", occurrenceCount: 3, originalText: "teh" },
      { correction: "at", occurrenceCount: 2, originalText: "in" },
      { correction: "on", occurrenceCount: 2, originalText: "in" },
      { correction: "y", occurrenceCount: 2, originalText: "x" },
    ]);
  });
});

// Progress reads the Learner's work: a practice-origin Writing Sample, written inside the
// Academy, stays out of every insight and of its evidence (docs/adr/0010, docs/adr/0030). The
// Academy's own trend reads it (docs/adr/0027).
describe("Progress Insights and practice writing", () => {
  const work = retainedEvaluation("work", MOMENT, {
    findings: [findingOf("Spelling", "teh", "the")],
    score: 80,
  });
  // A practice sample that would move every insight: another Error Category, score, word count
  // and Correction, and a recurring one.
  const practice: Evaluation = {
    ...retainedEvaluation("practice", MOMENT, {
      findings: [
        findingOf("Article", "a", "an"),
        findingOf("Spelling", "teh", "the"),
      ],
      score: 40,
    }),
    evaluatedEnglishWordCount: 20,
  };
  const selections: readonly ProgressEvidenceSelection[] = [
    { kind: "finding-rate" },
    { kind: "average-score" },
    { category: "Spelling", kind: "category" },
    { category: "Article", kind: "category" },
    { correction: "the", kind: "correction", originalText: "teh" },
    { correction: "an", kind: "correction", originalText: "a" },
  ];

  // What Progress reads after the work sample alone, and after it and the practice sample.
  const withAndWithoutPractice = <A, E>(
    read: Effect.Effect<A, E, Database | CurrentLearner>
  ) =>
    Promise.all([
      afterRetainingWithOrigins([[work, "work"]], read),
      afterRetainingWithOrigins(
        [
          [work, "work"],
          [practice, "practice"],
        ],
        read
      ),
    ]).then(([workOnly, withPractice]) => ({ withPractice, workOnly }));

  it("leaves practice-origin Writing Samples out of every insight by default", async () => {
    const summaries = await withAndWithoutPractice(
      Effect.all([
        getProgressSummary({ period: "all" }),
        getProgressSummary(
          { period: "30-days" },
          new Date("2026-09-08T12:00:00.000Z")
        ),
      ])
    );

    expect(
      summaries.workOnly.map(({ evaluationCount, findingCount }) => [
        evaluationCount,
        findingCount,
      ])
    ).toStrictEqual([
      [1, 1],
      [1, 1],
    ]);
    expect(summaries.withPractice).toStrictEqual(summaries.workOnly);
  });

  it("leaves practice-origin Writing Samples out of the evidence of every insight", async () => {
    const evidence = await withAndWithoutPractice(
      pipe(
        selections,
        Effect.forEach((selection) =>
          getProgressEvidence({ period: "all", selection })
        )
      )
    );

    expect(
      evidence.workOnly.map(({ evaluations }) => evaluations.length)
    ).toStrictEqual([1, 1, 1, 0, 1, 0]);
    expect(evidence.withPractice).toStrictEqual(evidence.workOnly);
  });
});
