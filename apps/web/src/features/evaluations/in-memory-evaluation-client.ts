// A fake Evaluation client for the screen tests: it answers from explicit fixtures and computes
// Progress from the Evaluations it holds, as the server does. Ported from PE
// apps/web/src/features/evaluations/in-memory-evaluation-client.ts (5e831bb).
import type {
  CapturedPrompts,
  Evaluation,
  EvaluationSubmissionResult,
  ProficiencyBand,
  ProgressEvidenceEvaluation,
  ProgressEvidenceFinding,
  ProgressPeriod,
  ProgressSegment,
  SetupStatus,
  TextKind,
} from "@grifando/contract";
import { progressByKind, progressSeries } from "@grifando/core/progress-series";
import { DateTime, Option } from "effect";

import { EvaluationRequestError } from "./evaluation-client";
import type { EvaluationClient } from "./evaluation-client";

type ScenarioCorrectedText =
  | { readonly kind: "literal"; readonly value: string }
  | { readonly kind: "submitted-writing" };

interface CreatedEvaluationScenario {
  readonly correctedText: ScenarioCorrectedText;
  // The Evaluation the scenario answers; its Text Kind is the one the submission declares.
  readonly detail: Omit<
    Evaluation,
    "correctedText" | "id" | "originalText" | "textKind"
  >;
  readonly kind: "created";
}

export type InMemoryEvaluationScenario =
  | CreatedEvaluationScenario
  | { readonly error: Error; readonly kind: "failure" }
  | { readonly kind: "no-english" };

type InMemoryDeletionScenario =
  | { readonly error: Error; readonly kind: "failure" }
  | { readonly kind: "deleted" };

interface InMemoryEvaluationClientOptions {
  readonly attempts?: readonly InMemoryEvaluationScenario[];
  /** The Captured Prompts the server would list; none, and every agent off, when left out. */
  readonly capturedPrompts?: CapturedPrompts;
  readonly currentRubricVersion?: string;
  readonly deletionAttempts?: readonly InMemoryDeletionScenario[];
  readonly fallback?: CreatedEvaluationScenario;
  readonly now?: () => Date;
  readonly seededEvaluations?: readonly Evaluation[];
  readonly setupStatus?: SetupStatus;
}

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

const PERIOD_DURATIONS: Record<Exclude<ProgressPeriod, "all">, number> = {
  "30-days": 30 * DAY_IN_MILLISECONDS,
  "7-days": 7 * DAY_IN_MILLISECONDS,
};

const roundToOneDecimal = (value: number) => Math.round(value * 10) / 10;

const proficiencyBandForScore = (score: number): ProficiencyBand => {
  if (score >= 85) {
    return "Natural";
  }
  if (score >= 70) {
    return "Clear";
  }
  if (score >= 50) {
    return "Understandable";
  }
  return "Needs revision";
};

const correctionKeyFor = (originalText: string, correction: string) =>
  JSON.stringify([originalText, correction]);

const toEvidenceEvaluation = ({
  band,
  evaluatedAt,
  evaluatedEnglishWordCount,
  findings,
  id,
  score,
  summary,
}: Evaluation): ProgressEvidenceEvaluation => ({
  band,
  evaluatedAt,
  evaluatedEnglishWordCount,
  findingCount: findings.length,
  id,
  score,
  summary,
});

const evidenceFindingsOf = (
  evaluation: Evaluation
): readonly ProgressEvidenceFinding[] =>
  evaluation.findings.map((finding, findingIndex) => ({
    category: finding.category,
    correction: finding.correction,
    evaluatedAt: evaluation.evaluatedAt,
    evaluationId: evaluation.id,
    evaluationSummary: evaluation.summary,
    explanation: finding.explanation,
    findingIndex,
    originalText: finding.originalText,
    severity: finding.severity,
  }));

const summarizeSegment = (
  evaluations: readonly Evaluation[],
  rubricVersion: string
): ProgressSegment => {
  const evaluationCount = evaluations.length;
  const evaluatedEnglishWordCount = evaluations.reduce(
    (total, evaluation) => total + evaluation.evaluatedEnglishWordCount,
    0
  );
  const findingCount = evaluations.reduce(
    (total, evaluation) => total + evaluation.findings.length,
    0
  );
  const unroundedAverageScore =
    evaluationCount === 0
      ? null
      : evaluations.reduce((total, evaluation) => total + evaluation.score, 0) /
        evaluationCount;
  const averageScore =
    unroundedAverageScore === null
      ? null
      : roundToOneDecimal(unroundedAverageScore);
  const categoryEvaluationCounts = new Map<
    Evaluation["findings"][number]["category"],
    number
  >();
  const categoryFindingCounts = new Map<
    Evaluation["findings"][number]["category"],
    number
  >();
  const correctionCounts = new Map<
    string,
    { correction: string; occurrenceCount: number; originalText: string }
  >();

  for (const evaluation of evaluations) {
    const evaluationCategories = new Set(
      evaluation.findings.map((finding) => finding.category)
    );

    for (const category of evaluationCategories) {
      categoryEvaluationCounts.set(
        category,
        (categoryEvaluationCounts.get(category) ?? 0) + 1
      );
    }

    for (const finding of evaluation.findings) {
      categoryFindingCounts.set(
        finding.category,
        (categoryFindingCounts.get(finding.category) ?? 0) + 1
      );

      const correctionKey = correctionKeyFor(
        finding.originalText,
        finding.correction
      );
      const correction = correctionCounts.get(correctionKey);

      correctionCounts.set(correctionKey, {
        correction: finding.correction,
        occurrenceCount: (correction?.occurrenceCount ?? 0) + 1,
        originalText: finding.originalText,
      });
    }
  }

  return {
    averageBand:
      averageScore === null ? null : proficiencyBandForScore(averageScore),
    averageScore,
    categoryDistributions: [...categoryFindingCounts]
      .map(([category, count]) => ({ category, findingCount: count }))
      .toSorted(
        (first, second) =>
          second.findingCount - first.findingCount ||
          first.category.localeCompare(second.category)
      ),
    categoryRecurrences: [...categoryEvaluationCounts]
      .map(([category, count]) => ({
        category,
        evaluationCount: count,
        recurrencePercentage:
          evaluationCount === 0 ? 0 : (count / evaluationCount) * 100,
      }))
      .toSorted(
        (first, second) =>
          second.recurrencePercentage - first.recurrencePercentage ||
          first.category.localeCompare(second.category)
      ),
    evaluatedEnglishWordCount,
    evaluationCount,
    findingCount,
    findingRate:
      evaluatedEnglishWordCount === 0
        ? null
        : (findingCount / evaluatedEnglishWordCount) * 100,
    recurringCorrections: [...correctionCounts.values()]
      .filter((correction) => correction.occurrenceCount > 1)
      .toSorted(
        (first, second) =>
          second.occurrenceCount - first.occurrenceCount ||
          first.originalText.localeCompare(second.originalText) ||
          first.correction.localeCompare(second.correction)
      ),
    rubricVersion,
  };
};

const DEFAULT_NO_CORRECTION_SCENARIO = {
  correctedText: { kind: "submitted-writing" },
  detail: {
    band: "Natural",
    evaluatedAt: "2026-09-01T12:00:00.000Z",
    evaluatedEnglishWordCount: 9,
    findings: [],
    model: "openai/gpt-5.6-terra",
    provider: "OpenRouter",
    rubricVersion: "1",
    score: 100,
    suggestions: [],
    summary: "No errors found.",
  },
  kind: "created",
} satisfies CreatedEvaluationScenario;

const NO_CAPTURED_PROMPTS: CapturedPrompts = {
  agents: [
    { agent: "claude-code", state: "off" },
    { agent: "codex", state: "off" },
    { agent: "antigravity", state: "off" },
  ],
  counts: { en: 0, mixed: 0, pt: 0, unknown: 0 },
  prompts: [],
};

export const createInMemoryEvaluationClient = ({
  attempts = [],
  capturedPrompts = NO_CAPTURED_PROMPTS,
  currentRubricVersion = "1",
  deletionAttempts = [],
  fallback = DEFAULT_NO_CORRECTION_SCENARIO,
  now = () => new Date(),
  seededEvaluations = [],
  setupStatus = {
    configured: true,
    dataLocation: "Session memory",
    model: "deterministic-test-model",
    provider: "Deterministic test adapter",
    rubricVersion: currentRubricVersion,
  },
}: InMemoryEvaluationClientOptions = {}): EvaluationClient => {
  const evaluations = new Map(
    seededEvaluations.map((evaluation) => [evaluation.id, evaluation])
  );
  const historySequence = new Map(
    seededEvaluations.map((evaluation, index) => [evaluation.id, index])
  );
  // The waiting Captured Prompts; one taken off the list leaves it, and its language's count.
  let captured = capturedPrompts;
  let attemptIndex = 0;
  let deletionAttemptIndex = 0;
  let nextHistorySequence = seededEvaluations.length;
  let nextIdentity = 1;

  const nextEvaluationId = () => {
    let candidate: string;

    do {
      candidate = `evaluation-${String(nextIdentity).padStart(3, "0")}`;
      nextIdentity += 1;
    } while (evaluations.has(candidate));

    return candidate;
  };

  const evaluationsNewestFirst = () =>
    [...evaluations.values()].toSorted((first, second) => {
      const evaluatedAtDifference =
        Date.parse(second.evaluatedAt) - Date.parse(first.evaluatedAt);

      if (evaluatedAtDifference !== 0) {
        return evaluatedAtDifference;
      }

      return (
        (historySequence.get(second.id) ?? 0) -
        (historySequence.get(first.id) ?? 0)
      );
    });

  // The Evaluations of the period, of one Text Kind when given (TK-07).
  const evaluationsInPeriod = (
    period: ProgressPeriod,
    textKind: TextKind | undefined
  ) => {
    const periodEnd = now().getTime();
    const periodStart =
      period === "all"
        ? Number.NEGATIVE_INFINITY
        : periodEnd - PERIOD_DURATIONS[period];

    return evaluationsNewestFirst().filter((evaluation) => {
      const evaluatedAt = Date.parse(evaluation.evaluatedAt);

      return (
        evaluatedAt >= periodStart &&
        evaluatedAt <= periodEnd &&
        (textKind === undefined || evaluation.textKind === textKind)
      );
    });
  };

  const compatibleEvaluationsInPeriod = (
    period: ProgressPeriod,
    textKind: TextKind | undefined
  ) =>
    evaluationsInPeriod(period, textKind).filter(
      (evaluation) => evaluation.rubricVersion === currentRubricVersion
    );

  return {
    deleteEvaluation(evaluationId) {
      const scenario = deletionAttempts[deletionAttemptIndex] ?? {
        kind: "deleted",
      };
      deletionAttemptIndex += 1;

      if (scenario.kind === "failure") {
        return Promise.reject(scenario.error);
      }

      evaluations.delete(evaluationId);
      historySequence.delete(evaluationId);
      return Promise.resolve();
    },

    evaluateWriting(originalText, textKind) {
      const scenario = attempts[attemptIndex] ?? fallback;
      attemptIndex += 1;

      if (scenario.kind === "failure") {
        return Promise.reject(scenario.error);
      }

      if (scenario.kind === "no-english") {
        return Promise.resolve({ kind: "no-english" });
      }

      const evaluation: Evaluation = {
        ...scenario.detail,
        correctedText:
          scenario.correctedText.kind === "submitted-writing"
            ? originalText
            : scenario.correctedText.value,
        id: nextEvaluationId(),
        originalText,
        textKind,
      };

      evaluations.set(evaluation.id, evaluation);
      historySequence.set(evaluation.id, nextHistorySequence);
      nextHistorySequence += 1;

      const result: EvaluationSubmissionResult = {
        evaluation,
        kind: "created",
      };
      return Promise.resolve(result);
    },

    getEvaluation(evaluationId) {
      return Promise.resolve(evaluations.get(evaluationId) ?? null);
    },

    getProgressEvidence({ period, selection, textKind }) {
      const contributingEvaluations = compatibleEvaluationsInPeriod(
        period,
        textKind
      ).filter(
        (evaluation) =>
          selection.kind !== "bucket" ||
          (Date.parse(evaluation.evaluatedAt) >= Date.parse(selection.from) &&
            Date.parse(evaluation.evaluatedAt) < Date.parse(selection.to))
      );
      const matchesSelection = (finding: ProgressEvidenceFinding) => {
        if (selection.kind === "category") {
          return finding.category === selection.category;
        }

        if (selection.kind === "correction") {
          return (
            finding.originalText === selection.originalText &&
            finding.correction === selection.correction
          );
        }

        return selection.kind === "finding-rate" || selection.kind === "bucket";
      };
      const findings = contributingEvaluations.flatMap((evaluation) =>
        evidenceFindingsOf(evaluation).filter(matchesSelection)
      );
      const contributingIdentities = new Set(
        findings.map((finding) => finding.evaluationId)
      );
      const evaluationsForSelection =
        selection.kind === "average-score" ||
        selection.kind === "finding-rate" ||
        selection.kind === "bucket"
          ? contributingEvaluations
          : contributingEvaluations.filter((evaluation) =>
              contributingIdentities.has(evaluation.id)
            );

      return Promise.resolve({
        evaluations: evaluationsForSelection.map(toEvidenceEvaluation),
        findings,
        period,
        rubricVersion: currentRubricVersion,
        selection,
      });
    },

    getProgressSummary({ period, textKind, timeZone }) {
      const evaluationsForPeriod = evaluationsInPeriod(period, textKind);
      const currentEvaluations = evaluationsForPeriod.filter(
        (evaluation) => evaluation.rubricVersion === currentRubricVersion
      );
      const incompatibleRubricVersions = [
        ...new Set(
          evaluationsForPeriod
            .map((evaluation) => evaluation.rubricVersion)
            .filter((rubricVersion) => rubricVersion !== currentRubricVersion)
        ),
      ].toSorted((first, second) => first.localeCompare(second));

      return Promise.resolve({
        ...summarizeSegment(currentEvaluations, currentRubricVersion),
        byKind: progressByKind(
          evaluationsInPeriod(period, undefined).filter(
            (evaluation) => evaluation.rubricVersion === currentRubricVersion
          )
        ),
        incompatibleSegments: incompatibleRubricVersions.map((rubricVersion) =>
          summarizeSegment(
            evaluationsForPeriod.filter(
              (evaluation) => evaluation.rubricVersion === rubricVersion
            ),
            rubricVersion
          )
        ),
        period,
        // The days of the time zone asked for; UTC's, as the server answers, without a usable one.
        series: progressSeries(currentEvaluations, {
          now: now(),
          period,
          timeZone:
            timeZone === undefined
              ? undefined
              : Option.getOrUndefined(DateTime.zoneMakeNamed(timeZone)),
        }),
      });
    },

    getSetupStatus() {
      return Promise.resolve(setupStatus);
    },

    listCapturedPrompts() {
      return Promise.resolve(captured);
    },

    removeCapturedPrompt(capturedPromptId) {
      const removed = captured.prompts.find(
        (prompt) => prompt.id === capturedPromptId
      );
      if (removed === undefined) {
        return Promise.reject(
          new EvaluationRequestError({ status: 404 }, { code: "not-found" })
        );
      }
      captured = {
        ...captured,
        counts: {
          ...captured.counts,
          [removed.language]: captured.counts[removed.language] - 1,
        },
        prompts: captured.prompts.filter(
          (prompt) => prompt.id !== capturedPromptId
        ),
      };
      return Promise.resolve();
    },

    listEvaluations() {
      const summaries = evaluationsNewestFirst().map(
        ({
          band,
          evaluatedAt,
          evaluatedEnglishWordCount,
          findings,
          id,
          rubricVersion,
          score,
          summary,
          textKind,
        }) => ({
          band,
          evaluatedAt,
          evaluatedEnglishWordCount,
          findingCount: findings.length,
          id,
          rubricVersion,
          score,
          summary,
          textKind,
        })
      );

      return Promise.resolve(summaries);
    },
  };
};
