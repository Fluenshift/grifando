// The Learner's Writing Samples as the Academy reads them, through the read-only Evaluation views
// of @grifando/db (AGENTS.md, Code): a sample's text and its Findings' byte ranges, which place an
// Occurrence's sentence in the Exercise's notes (#424, #446).
import { Database, evaluationsView, findingsView } from "@grifando/db";
import { and, eq, inArray } from "drizzle-orm";
import { Effect } from "effect";

import { CurrentLearner } from "../learner-identity";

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
  "WritingSampleRepository.findWritingSamples"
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
