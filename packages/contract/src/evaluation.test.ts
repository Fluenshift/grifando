import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import {
  ERROR_CATEGORIES,
  Evaluation,
  EvaluationSubmissionResult,
  EvaluationSummary,
  FINDING_SEVERITIES,
  PROFICIENCY_BANDS,
  PROGRESS_PERIODS,
  ProgressEvidence,
  ProgressEvidenceRequest,
  ProgressSummary,
  SetupStatus,
  TEXT_KINDS,
  TextKind,
  WRITING_SAMPLE_ORIGINS,
  WritingSampleOrigin,
  WritingSampleRequest,
} from "./evaluation";

// An Evaluation as PE's server returns it (apps/web/src/features/evaluations/evaluation-client.ts
// at 5e831bb).
const evaluation = {
  band: "Natural",
  correctedText: "Run the test before you merge.",
  evaluatedAt: "2026-09-07T12:00:00.000Z",
  evaluatedEnglishWordCount: 6,
  findings: [
    {
      byteEnd: 12,
      byteStart: 8,
      category: "Spelling",
      correction: "test",
      explanation: "The word is misspelled.",
      originalText: "tset",
      severity: "Minor",
    },
  ],
  id: "evaluation-1",
  model: "openai/gpt-5.6-terra",
  originalText: "Run the tset before you merge.",
  provider: "OpenRouter",
  rubricVersion: "1",
  score: 85,
  suggestions: [
    {
      alternative: "merge it",
      byteEnd: 29,
      byteStart: 24,
      explanation:
        "The original may be valid; add the object if it is unclear.",
      originalText: "merge",
    },
  ],
  summary: "One local spelling error.",
  textKind: "pull-request",
};

const segment = {
  averageBand: "Natural",
  averageScore: 85,
  categoryDistributions: [{ category: "Spelling", findingCount: 1 }],
  categoryRecurrences: [
    { category: "Spelling", evaluationCount: 1, recurrencePercentage: 100 },
  ],
  evaluatedEnglishWordCount: 6,
  evaluationCount: 1,
  findingCount: 1,
  findingRate: 16.67,
  recurringCorrections: [
    { correction: "test", occurrenceCount: 1, originalText: "tset" },
  ],
  rubricVersion: "1",
};

// Progress evidence for one selection, as the server returns it.
const evidence = (selection: unknown) => ({
  evaluations: [
    {
      band: "Natural",
      evaluatedAt: "2026-09-07T12:00:00.000Z",
      evaluatedEnglishWordCount: 6,
      findingCount: 1,
      id: "evaluation-1",
      score: 85,
      summary: "One local spelling error.",
    },
  ],
  findings: [
    {
      category: "Spelling",
      correction: "test",
      evaluatedAt: "2026-09-07T12:00:00.000Z",
      evaluationId: "evaluation-1",
      evaluationSummary: "One local spelling error.",
      explanation: "The word is misspelled.",
      findingIndex: 0,
      originalText: "tset",
      severity: "Minor",
    },
  ],
  period: "all",
  rubricVersion: "1",
  selection,
});

const requestOf = (selection: object) => ({ period: "30-days", selection });

describe("Evaluation contract", () => {
  it("keeps the closed value sets of Rubric Version 1 in their order", () => {
    expect(ERROR_CATEGORIES).toStrictEqual([
      "Spelling",
      "Article",
      "Verb form/tense",
      "Preposition",
      "Word choice",
      "Grammar/syntax",
      "Punctuation/capitalization",
      "Clarity",
      "Other",
    ]);
    expect(FINDING_SEVERITIES).toStrictEqual(["Minor", "Moderate", "Major"]);
    expect(PROFICIENCY_BANDS).toStrictEqual([
      "Needs revision",
      "Understandable",
      "Clear",
      "Natural",
    ]);
    expect(PROGRESS_PERIODS).toStrictEqual(["7-days", "30-days", "all"]);
  });

  it("decodes an Evaluation as the server returns it, with or without byte offsets", () => {
    const withoutOffsets = {
      ...evaluation,
      findings: evaluation.findings.map(
        ({ byteEnd: _end, byteStart: _start, ...finding }) => finding
      ),
      suggestions: [
        {
          explanation: "The original may be valid.",
          originalText: "merge",
        },
      ],
    };

    expect(Schema.decodeUnknownSync(Evaluation)(evaluation)).toStrictEqual(
      evaluation
    );
    expect(Schema.decodeUnknownSync(Evaluation)(withoutOffsets)).toStrictEqual(
      withoutOffsets
    );
  });

  it("rejects a category, severity, band or score outside Rubric Version 1", () => {
    const [finding] = evaluation.findings;
    const decode = Schema.decodeUnknownSync(Evaluation);

    expect(() =>
      decode({ ...evaluation, findings: [{ ...finding, category: "Style" }] })
    ).toThrow(
      'Expected "Spelling" | "Article" | "Verb form/tense" | "Preposition" | "Word choice" | "Grammar/syntax" | "Punctuation/capitalization" | "Clarity" | "Other"'
    );
    expect(() =>
      decode({
        ...evaluation,
        findings: [{ ...finding, severity: "Critical" }],
      })
    ).toThrow('Expected "Minor" | "Moderate" | "Major"');
    expect(() => decode({ ...evaluation, band: "Fluent" })).toThrow(
      'Expected "Needs revision" | "Understandable" | "Clear" | "Natural"'
    );
    expect(() => decode({ ...evaluation, score: 85.5 })).toThrow(
      "Expected an integer"
    );
    expect(() => decode({ ...evaluation, score: 101 })).toThrow(
      "Expected a value between 0 and 100"
    );
  });

  it("decodes both outcomes of a submission", () => {
    const decode = Schema.decodeUnknownSync(EvaluationSubmissionResult);

    expect(decode({ evaluation, kind: "created" })).toStrictEqual({
      evaluation,
      kind: "created",
    });
    expect(decode({ kind: "no-english" })).toStrictEqual({
      kind: "no-english",
    });
  });

  it("decodes the History summary, Progress and setup status", () => {
    const summary = {
      band: "Natural",
      evaluatedAt: "2026-09-07T12:00:00.000Z",
      evaluatedEnglishWordCount: 20,
      findingCount: 1,
      id: "evaluation-1",
      rubricVersion: "1",
      score: 85,
      summary: "One local spelling error.",
      textKind: "pull-request",
    };
    const progress = {
      ...segment,
      incompatibleSegments: [
        {
          ...segment,
          averageBand: null,
          averageScore: null,
          findingRate: null,
          rubricVersion: "2",
        },
      ],
      period: "30-days",
      byKind: [],
      series: [
        {
          categoryDistributions: [{ category: "Spelling", findingCount: 1 }],
          evaluatedEnglishWordCount: 9,
          evaluationCount: 1,
          findingCount: 1,
          findingRate: 11.1,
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
      ],
    };
    const selections = [
      { kind: "finding-rate" },
      { kind: "average-score" },
      { category: "Spelling", kind: "category" },
      { correction: "test", kind: "correction", originalText: "tset" },
    ];
    // Decoded as the web app decodes a response: from JSON of unknown shape.
    const setup: unknown = {
      configured: true,
      dataLocation: "./.data/pglite",
      model: "openai/gpt-5.6-terra",
      provider: "OpenRouter",
      rubricVersion: "1",
    };

    expect(Schema.decodeUnknownSync(EvaluationSummary)(summary)).toStrictEqual(
      summary
    );
    expect(Schema.decodeUnknownSync(ProgressSummary)(progress)).toStrictEqual(
      progress
    );
    expect(
      selections.map((selection) =>
        Schema.decodeUnknownSync(ProgressEvidence)(evidence(selection))
      )
    ).toStrictEqual(selections.map((selection) => evidence(selection)));
    expect(Schema.decodeUnknownSync(SetupStatus)(setup)).toStrictEqual(setup);
  });

  it("accepts exactly the work and practice origins of a Writing Sample", () => {
    expect(WRITING_SAMPLE_ORIGINS).toStrictEqual(["work", "practice"]);
    expect(
      ["work", "practice"].map((origin) =>
        Schema.decodeUnknownSync(WritingSampleOrigin)(origin)
      )
    ).toStrictEqual(["work", "practice"]);
    expect(() =>
      Schema.decodeUnknownSync(WritingSampleOrigin)("draft")
    ).toThrow('Expected "work" | "practice"');
  });

  it("accepts exactly the Text Kinds of the spec, in their order", () => {
    expect(TEXT_KINDS).toStrictEqual([
      "prompt",
      "issue",
      "pull-request",
      "other",
    ]);
    expect(
      ["prompt", "issue", "pull-request", "other"].map((kind) =>
        Schema.decodeUnknownSync(TextKind)(kind)
      )
    ).toStrictEqual(["prompt", "issue", "pull-request", "other"]);
    expect(() => Schema.decodeUnknownSync(TextKind)("issue-comment")).toThrow(
      'Expected "prompt" | "issue" | "pull-request" | "other"'
    );
  });

  it("takes a Writing Sample request with or without a Text Kind, and no other value (TK-01, TK-02)", () => {
    const decode = Schema.decodeUnknownSync(WritingSampleRequest);
    const kindless = { writingSample: "Run the test." };
    const declared = {
      textKind: "pull-request",
      writingSample: "Run the test.",
    };

    expect(decode(kindless)).toStrictEqual(kindless);
    expect(decode(declared)).toStrictEqual(declared);
    expect(() => decode({ ...kindless, textKind: "tweet" })).toThrow(
      'Expected "prompt" | "issue" | "pull-request" | "other"'
    );
    expect(() => decode({ ...kindless, textKind: null })).toThrow(
      'Expected "prompt" | "issue" | "pull-request" | "other"'
    );
  });

  it("requires the Text Kind of an Evaluation and of its History summary (TK-03)", () => {
    const { textKind: _kind, ...kindless } = evaluation;
    const summary = {
      band: "Natural",
      evaluatedAt: "2026-09-07T12:00:00.000Z",
      id: "evaluation-1",
      rubricVersion: "1",
      score: 85,
      summary: "One local spelling error.",
    };

    expect(() => Schema.decodeUnknownSync(Evaluation)(kindless)).toThrow(
      "Missing key"
    );
    expect(() => Schema.decodeUnknownSync(EvaluationSummary)(summary)).toThrow(
      "Missing key"
    );
  });

  it("carries an optional Text Kind beside an evidence request's period and selection (TK-07)", () => {
    const decode = Schema.decodeUnknownSync(ProgressEvidenceRequest);
    const unfiltered = { period: "all", selection: { kind: "finding-rate" } };
    const filtered = { ...unfiltered, textKind: "pull-request" };

    expect(decode(unfiltered)).toStrictEqual(unfiltered);
    expect(decode(filtered)).toStrictEqual(filtered);
    expect(() => decode({ ...unfiltered, textKind: "tweet" })).toThrow(
      'Expected "prompt" | "issue" | "pull-request" | "other"'
    );
  });

  it("carries a bucket selection of two ISO instants, and refuses anything else (PC-05)", () => {
    const bucket = {
      from: "2026-09-07T03:00:00.000Z",
      kind: "bucket",
      to: "2026-09-08T03:00:00.000Z",
    };
    const is = Schema.is(ProgressEvidenceRequest);

    expect(is(requestOf(bucket))).toBe(true);
    expect(is(requestOf({ ...bucket, to: "later" }))).toBe(false);
    expect(is(requestOf({ ...bucket, from: "2026-13-45T00:00:00Z" }))).toBe(
      false
    );
    expect(is(requestOf({ from: bucket.from, kind: "bucket" }))).toBe(false);
  });

  it("carries a Progress evidence selection in a request body, whole or not at all", () => {
    const request = {
      period: "all",
      selection: {
        correction: "an apple",
        kind: "correction",
        originalText: "a apple",
      },
    };
    const refused = [
      {
        period: "all",
        selection: { kind: "correction", originalText: "a apple" },
      },
      { period: "all", selection: { category: "Style", kind: "category" } },
      { period: "year", selection: { kind: "finding-rate" } },
      { period: "all" },
    ];

    expect(
      Schema.decodeUnknownSync(ProgressEvidenceRequest)(request)
    ).toStrictEqual(request);
    expect(
      refused.map((body) => Schema.is(ProgressEvidenceRequest)(body))
    ).toStrictEqual([false, false, false, false]);
  });
});
