// Exercises from the Learner's own Mistake Patterns, and their Attempts. Ported from Grifando
// src/server/domain/exercises/exerciseService.ts (74dbb9f): generation needs a Trainer, grading
// an Attempt is deterministic and does not, and the explanation of an Attempt never changes its
// grade.
import { errorCategoryOf } from "@grifando/contract";
import type {
  ExerciseGenerationRequest,
  ExercisePattern,
  GeneratedExercise,
  OccurrenceSentence,
  PatternOccurrence,
} from "@grifando/contract";
import { evaluateExerciseAnswer } from "@grifando/core/answer-checking";
import {
  DEFAULT_ABILITY,
  targetLevel,
  updateAbility,
} from "@grifando/core/difficulty";
import { assignExerciseTypeFor } from "@grifando/core/exercise-type";
import { applyExerciseResult } from "@grifando/core/mastery";
import {
  selectPatternsForPractice,
  selectReviewSet,
} from "@grifando/core/selection";
import { sentenceAround, sentenceAroundBytes } from "@grifando/core/sentence";
import { Effect } from "effect";

import {
  getCategoryAbilities,
  setCategoryAbility,
} from "./category-ability-repository";
import { NotFoundError } from "./errors";
import {
  createAttempt,
  createExercises,
  findAttempt,
  findExercise,
  listPendingExercises,
} from "./exercise-repository";
import type { Exercise } from "./exercise-repository";
import {
  findPattern,
  listPatternIdsForEvaluation,
  listPatterns,
  recordAttempt,
} from "./mistake-pattern-repository";
import type { MistakePattern } from "./mistake-pattern-repository";
import { listOccurrencesOfPatterns } from "./occurrence-repository";
import type { PatternOccurrenceRow } from "./occurrence-repository";
import type { TrainerMethods } from "./trainer/trainer-model";
import { findWritingSamples } from "./writing-sample-repository";
import type { WritingSampleSpans } from "./writing-sample-repository";

export type { Exercise } from "./exercise-repository";
export { NotFoundError } from "./errors";

export interface SubmitAttemptResult {
  readonly attemptId: string;
  readonly exercise: GeneratedExercise;
  readonly explanation: string;
  readonly isCorrect: boolean;
}

/** An Exercise with the Mistake Pattern it practices, or null once that pattern is gone. */
export interface ExerciseWithPattern extends Exercise {
  readonly pattern: ExercisePattern | null;
}

// How many of a pattern's newest Occurrences the Exercise's notes show: the one they quote, and
// three more under Onde ele apareceu, as H lays them out (#424).
const OCCURRENCES_SHOWN = 4;

/** Where a pattern appeared in the Learner's texts. */
interface PatternInTexts {
  readonly occurrences: readonly PatternOccurrence[];
  readonly sentence: OccurrenceSentence | null;
}

// The sentence of its Writing Sample around an Occurrence's span. A Finding's Occurrence finds it
// by the Finding's byte range. A Naturalness Note's has no Finding, so it takes the first place
// its Writing Sample holds the note's span: the Trainer quotes the span from that text, and a
// span it did not quote verbatim leaves no sentence, only the span.
const sentenceOf = (
  occurrence: PatternOccurrenceRow,
  samples: ReadonlyMap<string, WritingSampleSpans>
): OccurrenceSentence | null => {
  const sample = samples.get(occurrence.evaluationId);
  if (sample === undefined) {
    return null;
  }
  if (occurrence.findingPosition !== null) {
    const range = sample.findings.get(occurrence.findingPosition);
    return range === undefined
      ? null
      : (sentenceAroundBytes(sample.text, range.byteStart, range.byteEnd) ??
          null);
  }
  const start = sample.text.indexOf(occurrence.originalSpan);
  return start === -1
    ? null
    : sentenceAround(
        sample.text,
        start,
        start + occurrence.originalSpan.length
      );
};

// The newest Occurrences of each pattern, and the sentence around the newest one (#424).
const readPatternInTexts = Effect.fn("ExerciseService.readPatternInTexts")(
  function* (patternIds: readonly string[]) {
    const rows = yield* listOccurrencesOfPatterns(patternIds);
    const newestFirst = new Map<string, PatternOccurrenceRow[]>();
    for (const row of rows) {
      const shown = newestFirst.get(row.patternId) ?? [];
      if (shown.length < OCCURRENCES_SHOWN) {
        newestFirst.set(row.patternId, [...shown, row]);
      }
    }
    const samples = yield* findWritingSamples(
      [...newestFirst.values()].flatMap((shown) =>
        shown.slice(0, 1).map((row) => row.evaluationId)
      )
    );
    return new Map(
      [...newestFirst].map(([patternId, shown]): [string, PatternInTexts] => {
        const [newest] = shown;
        return [
          patternId,
          {
            occurrences: shown.map((row) => ({
              correction: row.correctedSpan,
              evaluatedAt: row.evaluatedAt.toISOString(),
              original: row.originalSpan,
              textKind: row.textKind,
            })),
            sentence: newest === undefined ? null : sentenceOf(newest, samples),
          },
        ];
      })
    );
  }
);

// The view of each Mistake Pattern an Exercise may practice, as the Exercise's notes show it
// (docs/adr/0054): its example, its Mistake Category, whether an Occurrence of it carries L1
// Transfer, as the Mistake Notebook reads it, how many times it came back, and where (#424).
const patternViews = (
  patterns: readonly MistakePattern[],
  l1TransferIds: ReadonlySet<string>,
  inTexts: ReadonlyMap<string, PatternInTexts>
): ReadonlyMap<string, ExercisePattern> =>
  new Map(
    patterns.map((pattern) => [
      pattern.id,
      {
        category: pattern.category,
        exampleCorrection: pattern.exampleCorrection,
        exampleOriginal: pattern.exampleOriginal,
        l1Transfer: l1TransferIds.has(pattern.id),
        occurrenceCount: pattern.occurrenceCount,
        occurrences: inTexts.get(pattern.id)?.occurrences ?? [],
        sentence: inTexts.get(pattern.id)?.sentence ?? null,
      },
    ])
  );

// The ids of the Learner's patterns with an Occurrence that carries L1 Transfer.
const listL1TransferIds = Effect.fn("ExerciseService.listL1TransferIds")(
  function* () {
    const patterns = yield* listPatterns({ l1TransferOnly: true });
    return new Set(patterns.map((pattern) => pattern.id));
  }
);

// Each Exercise with the Mistake Pattern it practices, or null once that pattern is gone.
const withPatterns = (
  exercises: readonly Exercise[],
  views: ReadonlyMap<string, ExercisePattern>
) =>
  exercises.map((exercise): ExerciseWithPattern => ({
    ...exercise,
    pattern:
      exercise.sourcePatternId === null
        ? null
        : (views.get(exercise.sourcePatternId) ?? null),
  }));

// The Learner's Exercises without an Attempt, oldest first, each with its Mistake Pattern. With
// none pending, no pattern is read.
export const listPendingWithPatterns = Effect.fn(
  "ExerciseService.listPendingWithPatterns"
)(function* () {
  const pending = yield* listPendingExercises();
  if (pending.length === 0) {
    return [];
  }
  const patternIds = new Set(
    pending.flatMap(({ sourcePatternId }) =>
      sourcePatternId === null ? [] : [sourcePatternId]
    )
  );
  return withPatterns(
    pending,
    patternViews(
      yield* listPatterns(),
      yield* listL1TransferIds(),
      yield* readPatternInTexts([...patternIds])
    )
  );
});

const DEFAULT_PRACTICE_SET_SIZE = 4;

// Builds a practice set from the Learner's actual weak patterns, never generic, random English
// exercises (Grifando SPEC.md §5.4). Each Exercise records the model that generated it.
export const generatePracticeSet = Effect.fn(
  "ExerciseService.generatePracticeSet"
)(function* (
  trainer: TrainerMethods,
  count = DEFAULT_PRACTICE_SET_SIZE,
  options: ExerciseGenerationRequest = {}
) {
  const { errorCategory } = options;
  const patterns = yield* listPatterns();
  const allPatterns =
    errorCategory === undefined
      ? patterns
      : patterns.filter(
          ({ category }) => errorCategoryOf(category) === errorCategory
        );
  const now = new Date();
  // The daily session: after a piece of writing, the patterns of that Evaluation's Occurrences
  // are interleaved with the most-due older patterns (Grifando's afterSessionId).
  const selected =
    options.afterEvaluationId === undefined
      ? selectPatternsForPractice([...allPatterns], count, now)
      : selectReviewSet(
          [...allPatterns],
          count,
          now,
          yield* listPatternIdsForEvaluation(options.afterEvaluationId)
        );

  if (selected.length === 0) {
    return [];
  }

  // Read before the Trainer is called: once the Exercises are saved, the round only needs to be
  // answered.
  const views = patternViews(
    allPatterns,
    yield* listL1TransferIds(),
    yield* readPatternInTexts(selected.map((pattern) => pattern.id))
  );
  const abilities = yield* getCategoryAbilities();
  const targets = selected.map((pattern, index) => ({
    category: pattern.category,
    difficulty: targetLevel(abilities.get(pattern.category) ?? DEFAULT_ABILITY),
    exampleCorrection: pattern.exampleCorrection,
    exampleOriginal: pattern.exampleOriginal,
    type: assignExerciseTypeFor(pattern, index),
  }));

  const generated = yield* trainer.generateExercises(targets);

  const created = yield* createExercises(
    generated.exercises.flatMap((item, index) => {
      const pattern = selected[index];
      const target = targets[index];
      return pattern === undefined || target === undefined
        ? []
        : [
            {
              difficulty: target.difficulty,
              model: generated.model,
              promptData: item,
              sourcePatternId: pattern.id,
              type: item.type,
            },
          ];
    })
  );
  return withPatterns(created, views);
});

// Grades one answer against its Exercise and moves the pattern's mastery, recall counters and
// Category Ability; no Trainer takes part.
export const submitAttempt = Effect.fn("ExerciseService.submitAttempt")(
  function* (exerciseId: string, learnerAnswer: string) {
    const exercise = yield* findExercise(exerciseId);
    if (exercise === null) {
      return yield* new NotFoundError({ resource: "Exercise" });
    }

    const { promptData } = exercise;
    const isCorrect = evaluateExerciseAnswer(promptData, learnerAnswer);

    // One moment for the Attempt and for the recall it records on the pattern, so a pattern
    // replayed from its Attempts gets the same time back (docs/adr/0031).
    const now = new Date();
    const attempt = yield* createAttempt({
      attemptedAt: now,
      exerciseId,
      feedback: promptData.explanation,
      isCorrect,
      learnerAnswer,
    });

    const pattern =
      exercise.sourcePatternId === null
        ? null
        : yield* findPattern(exercise.sourcePatternId);
    if (pattern !== null) {
      const nextState = applyExerciseResult(
        {
          consecutiveCorrectCount: pattern.consecutiveCorrectCount,
          masteryLevel: pattern.masteryLevel,
        },
        isCorrect,
        exercise.type
      );
      yield* recordAttempt(pattern.id, {
        ...nextState,
        attemptedAt: now,
        isCorrect,
      });

      if (exercise.difficulty !== null) {
        const abilities = yield* getCategoryAbilities();
        const ability = abilities.get(pattern.category) ?? DEFAULT_ABILITY;
        yield* setCategoryAbility(
          pattern.category,
          updateAbility(ability, exercise.difficulty, isCorrect)
        );
      }
    }

    const result: SubmitAttemptResult = {
      attemptId: attempt.id,
      exercise: promptData,
      explanation: promptData.explanation,
      isCorrect,
    };
    return result;
  }
);

// "Explain my answer": an optional explanation of one graded Attempt, or null when the Learner
// has no such Attempt on that Exercise. It never changes the grade and is not stored: the
// Attempt's feedback keeps the answer key's explanation.
export const explainAttempt = Effect.fn("ExerciseService.explainAttempt")(
  function* (
    trainer: TrainerMethods,
    input: { readonly attemptId: string; readonly exerciseId: string }
  ) {
    const attempt = yield* findAttempt(input);
    if (attempt === null) {
      return null;
    }

    const { explanation } = yield* trainer.explainAttempt({
      exercise: attempt.exercise.promptData,
      learnerAnswer: attempt.learnerAnswer,
    });
    return explanation;
  }
);
