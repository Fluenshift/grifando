import type { Evaluation } from "@grifando/contract";
import { describe, expect, test } from "vitest";

import { createInMemoryEvaluationClient } from "./in-memory-evaluation-client";
import type { InMemoryEvaluationScenario } from "./in-memory-evaluation-client";

// A retained Evaluation of 7 September 2026, of the given Rubric Version.
const seeded = (id: string, rubricVersion: string): Evaluation => ({
  band: "Clear",
  correctedText: "Text.",
  evaluatedAt: "2026-09-07T12:00:00.000Z",
  evaluatedEnglishWordCount: 50,
  findings: [],
  id,
  model: "fixture-model",
  originalText: "Text.",
  provider: "Fixture provider",
  rubricVersion,
  score: 90,
  suggestions: [],
  summary: `${id} summary`,
  textKind: "other",
});

describe("in-memory evaluation client", () => {
  test("applies an explicit fixture without interpreting the Writing Sample", async () => {
    const writingSample = "Keep tset exactly as submitted.";
    const scenario = {
      correctedText: { kind: "submitted-writing" },
      detail: {
        band: "Clear",
        evaluatedAt: "2026-09-01T12:00:00.000Z",
        evaluatedEnglishWordCount: 5,
        findings: [],
        model: "fixture-model",
        provider: "Fixture provider",
        rubricVersion: "1",
        score: 92,
        suggestions: [],
        summary: "Explicit frontend fixture.",
      },
      kind: "created",
    } satisfies InMemoryEvaluationScenario;
    const client = createInMemoryEvaluationClient({ attempts: [scenario] });

    const result = await client.evaluateWriting(writingSample, "other");

    expect(result).toMatchObject({
      evaluation: {
        correctedText: writingSample,
        findings: [],
        originalText: writingSample,
        score: 92,
      },
      kind: "created",
    });
  });

  test("keeps the Text Kind each submission declares, as the server does", async () => {
    const client = createInMemoryEvaluationClient();

    const created = await client.evaluateWriting(
      "Fix the flaky test.",
      "pull-request"
    );

    expect(created).toMatchObject({
      evaluation: { textKind: "pull-request" },
      kind: "created",
    });
    expect(await client.listEvaluations()).toMatchObject([
      { findingCount: 0, textKind: "pull-request" },
    ]);
  });

  test("reads Progress and its evidence of the Text Kind it is given", async () => {
    const client = createInMemoryEvaluationClient();
    await client.evaluateWriting("Fix the flaky test.", "pull-request");
    const issue = await client.evaluateWriting("The build is broken.", "issue");
    const issueId = issue.kind === "created" ? issue.evaluation.id : "";

    const filtered = await client.getProgressSummary({
      period: "all",
      textKind: "pull-request",
    });
    const unfiltered = await client.getProgressSummary({ period: "all" });
    const evidence = await client.getProgressEvidence({
      period: "all",
      selection: { kind: "finding-rate" },
      textKind: "issue",
    });

    expect(filtered.evaluationCount).toBe(1);
    expect(unfiltered.evaluationCount).toBe(2);
    expect(evidence.evaluations.map(({ id }) => id)).toStrictEqual([issueId]);
  });

  test("buckets Progress by day for the current Rubric Version, as the server does", async () => {
    const client = createInMemoryEvaluationClient({
      now: () => new Date("2026-09-08T12:00:00.000Z"),
      seededEvaluations: [seeded("current", "1"), seeded("older", "0")],
    });

    const summary = await client.getProgressSummary({ period: "7-days" });

    expect(
      summary.series.map(({ evaluationCount, startDate }) => ({
        evaluationCount,
        startDate,
      }))
    ).toStrictEqual([
      { evaluationCount: 0, startDate: "2026-09-01" },
      { evaluationCount: 0, startDate: "2026-09-02" },
      { evaluationCount: 0, startDate: "2026-09-03" },
      { evaluationCount: 0, startDate: "2026-09-04" },
      { evaluationCount: 0, startDate: "2026-09-05" },
      { evaluationCount: 0, startDate: "2026-09-06" },
      { evaluationCount: 1, startDate: "2026-09-07" },
      { evaluationCount: 0, startDate: "2026-09-08" },
    ]);
  });

  test("buckets Progress by the days of the time zone it is asked for, as the server does", async () => {
    const client = createInMemoryEvaluationClient({
      now: () => new Date("2026-09-08T12:00:00.000Z"),
      // 02:00 UTC on 7 September is still 6 September in São Paulo (UTC−3).
      seededEvaluations: [
        { ...seeded("late", "1"), evaluatedAt: "2026-09-07T02:00:00.000Z" },
      ],
    });

    const summary = await client.getProgressSummary({
      period: "7-days",
      timeZone: "America/Sao_Paulo",
    });

    expect(
      summary.series
        .filter(({ evaluationCount }) => evaluationCount > 0)
        .map(({ from, startDate }) => ({ from, startDate }))
    ).toStrictEqual([
      { from: "2026-09-06T03:00:00.000Z", startDate: "2026-09-06" },
    ]);
  });

  test("a no-English fixture creates no Evaluation", async () => {
    const client = createInMemoryEvaluationClient({
      attempts: [{ kind: "no-english" }],
    });

    await expect(
      client.evaluateWriting("npm --version", "other")
    ).resolves.toEqual({
      kind: "no-english",
    });
    await expect(client.getEvaluation("evaluation-001")).resolves.toBeNull();
  });
});
