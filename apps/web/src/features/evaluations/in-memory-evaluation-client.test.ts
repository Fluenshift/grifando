import { describe, expect, test } from "vitest";

import { createInMemoryEvaluationClient } from "./in-memory-evaluation-client";
import type { InMemoryEvaluationScenario } from "./in-memory-evaluation-client";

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
      { textKind: "pull-request" },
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
