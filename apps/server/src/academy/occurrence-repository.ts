// The Learner's Occurrences, counted and listed. Ported from Grifando
// src/server/domain/mistakes/mistakeOccurrence.repository.ts (74dbb9f): countByCategory and
// listByAnalysis. The Exercise's notes also read where a pattern's Occurrences came from (#424),
// through the read-only Evaluation views.
import type {
  MistakeCategory,
  MistakeSeverity,
  PracticeOccurrence,
  TextKind,
} from "@grifando/contract";
import type { CategoryCount } from "@grifando/core/analytics";
import {
  Database,
  evaluationsView,
  findingsView,
  occurrences,
} from "@grifando/db";
import { and, asc, count, desc, eq, gte, inArray } from "drizzle-orm";
import { Effect } from "effect";

import { CurrentLearner } from "../learner-identity";

export interface CountOccurrencesOptions {
  // Only the Occurrences recorded at or after this moment.
  readonly since?: Date;
}

// The Learner's Occurrences per Mistake Category, in no particular order.
export const countOccurrencesByCategory = Effect.fn(
  "OccurrenceRepository.countOccurrencesByCategory"
)(function* (options: CountOccurrencesOptions = {}) {
  const database = yield* Database;
  const learner = yield* CurrentLearner;
  const rows = yield* database.run((client) =>
    client
      .select({ category: occurrences.category, count: count() })
      .from(occurrences)
      .where(
        and(
          eq(occurrences.learnerId, learner.id),
          options.since === undefined
            ? undefined
            : gte(occurrences.createdAt, options.since)
        )
      )
      .groupBy(occurrences.category)
  );
  return rows.map((row): CategoryCount => ({
    category: row.category as MistakeCategory,
    count: row.count,
  }));
});

// The Learner's Occurrences from one Evaluation, in the order of its Findings; Naturalness Notes,
// which have no Finding, come last, in the Trainer's order (Grifando's listByAnalysis,
// docs/adr/0028).
export const listOccurrencesForEvaluation = Effect.fn(
  "OccurrenceRepository.listOccurrencesForEvaluation"
)(function* (evaluationId: string) {
  const database = yield* Database;
  const learner = yield* CurrentLearner;
  const rows = yield* database.run((client) =>
    client
      .select()
      .from(occurrences)
      .where(
        and(
          eq(occurrences.learnerId, learner.id),
          eq(occurrences.evaluationId, evaluationId)
        )
      )
      .orderBy(asc(occurrences.findingPosition), asc(occurrences.notePosition))
  );
  return rows.map((row): PracticeOccurrence => ({
    category: row.category as MistakeCategory,
    correctedSpan: row.correctedSpan,
    example: row.example,
    explanation: row.explanation,
    findingPosition: row.findingPosition,
    id: row.id,
    l1Transfer: row.l1Transfer,
    originalSpan: row.originalSpan,
    severity: row.severity as MistakeSeverity,
  }));
});

/** An Occurrence of one of the Learner's patterns, with the Text Kind and moment of its Evaluation. */
export interface PatternOccurrenceRow {
  readonly correctedSpan: string;
  readonly evaluatedAt: Date;
  readonly evaluationId: string;
  readonly findingPosition: number | null;
  readonly originalSpan: string;
  readonly patternId: string;
  readonly textKind: TextKind;
}

// The Learner's Occurrences of some of their Mistake Patterns, the newest Evaluation first, each
// with the Text Kind and the moment of the Evaluation it came from.
export const listOccurrencesOfPatterns = Effect.fn(
  "OccurrenceRepository.listOccurrencesOfPatterns"
)(function* (patternIds: readonly string[]) {
  if (patternIds.length === 0) {
    return [];
  }
  const database = yield* Database;
  const learner = yield* CurrentLearner;
  const rows = yield* database.run((client) =>
    client
      .select({
        correctedSpan: occurrences.correctedSpan,
        evaluatedAt: evaluationsView.evaluatedAt,
        evaluationId: occurrences.evaluationId,
        findingPosition: occurrences.findingPosition,
        originalSpan: occurrences.originalSpan,
        patternId: occurrences.patternId,
        textKind: evaluationsView.textKind,
      })
      .from(occurrences)
      .innerJoin(
        evaluationsView,
        and(
          eq(evaluationsView.learnerId, occurrences.learnerId),
          eq(evaluationsView.id, occurrences.evaluationId)
        )
      )
      .where(
        and(
          eq(occurrences.learnerId, learner.id),
          inArray(occurrences.patternId, [...patternIds])
        )
      )
      .orderBy(
        desc(evaluationsView.evaluatedAt),
        desc(evaluationsView.insertionOrder),
        asc(occurrences.findingPosition),
        asc(occurrences.notePosition)
      )
  );
  return rows.map((row): PatternOccurrenceRow => ({
    ...row,
    textKind: row.textKind as TextKind,
  }));
});

/** A Writing Sample's text, and the byte range of each of its Findings, by position. */
export interface WritingSampleSpans {
  readonly findings: ReadonlyMap<
    number,
    { readonly byteEnd: number; readonly byteStart: number }
  >;
  readonly text: string;
}

// The texts of some of the Learner's Writing Samples, by Evaluation, with their Findings' byte
// ranges.
export const findWritingSamples = Effect.fn(
  "OccurrenceRepository.findWritingSamples"
)(function* (evaluationIds: readonly string[]) {
  if (evaluationIds.length === 0) {
    return new Map<string, WritingSampleSpans>();
  }
  const database = yield* Database;
  const learner = yield* CurrentLearner;
  const [samples, ranges] = yield* database.run((client) =>
    Promise.all([
      client
        .select({
          id: evaluationsView.id,
          text: evaluationsView.originalText,
        })
        .from(evaluationsView)
        .where(
          and(
            eq(evaluationsView.learnerId, learner.id),
            inArray(evaluationsView.id, [...evaluationIds])
          )
        ),
      client
        .select({
          byteEnd: findingsView.byteEnd,
          byteStart: findingsView.byteStart,
          evaluationId: findingsView.evaluationId,
          position: findingsView.position,
        })
        .from(findingsView)
        .where(
          and(
            eq(findingsView.learnerId, learner.id),
            inArray(findingsView.evaluationId, [...evaluationIds])
          )
        ),
    ])
  );
  return new Map(
    samples.map((sample): [string, WritingSampleSpans] => [
      sample.id,
      {
        findings: new Map(
          ranges
            .filter((range) => range.evaluationId === sample.id)
            .map((range) => [
              range.position,
              { byteEnd: range.byteEnd, byteStart: range.byteStart },
            ])
        ),
        text: sample.text,
      },
    ])
  );
});
