// Exercises from the Learner's own Mistake Patterns, and their Attempts. Ported from Grifando
// src/server/domain/exercises/exerciseService.ts (74dbb9f): generation needs a Trainer, grading
// an Attempt is deterministic and does not, and the explanation of an Attempt never changes its
// grade.
import type { ExercisePattern, GeneratedExercise } from "@grifando/contract";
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
import type { TrainerMethods } from "./trainer/trainer-model";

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

// Each Exercise with the Mistake Pattern it practices, as the Exercise's notes show it
// (docs/adr/0054): its example, its Mistake Category, whether an Occurrence of it carries L1
// Transfer, as the Mistake Notebook reads it, and how many times it came back.
const withPatterns = Effect.fn("ExerciseService.withPatterns")(function* (
  exercises: readonly Exercise[]
) {
  const patterns = new Map(
    (yield* listPatterns()).map((pattern) => [pattern.id, pattern])
  );
  const l1TransferIds = new Set(
    (yield* listPatterns({ l1TransferOnly: true })).map((pattern) => pattern.id)
  );
  return exercises.map((exercise): ExerciseWithPattern => {
    const pattern =
      exercise.sourcePatternId === null
        ? undefined
        : patterns.get(exercise.sourcePatternId);
    return {
      ...exercise,
      pattern:
        pattern === undefined
          ? null
          : {
              category: pattern.category,
              exampleCorrection: pattern.exampleCorrection,
              exampleOriginal: pattern.exampleOriginal,
              l1Transfer: l1TransferIds.has(pattern.id),
              occurrenceCount: pattern.occurrenceCount,
            },
    };
  });
});

// The Learner's Exercises without an Attempt, oldest first, each with its Mistake Pattern.
export const listPendingWithPatterns = Effect.fn(
  "ExerciseService.listPendingWithPatterns"
)(function* () {
  return yield* withPatterns(yield* listPendingExercises());
});

const DEFAULT_PRACTICE_SET_SIZE = 4;

// Builds a practice set from the Learner's actual weak patterns, never generic, random English
// exercises (Grifando SPEC.md §5.4). Each Exercise records the model that generated it.
export const generatePracticeSet = Effect.fn(
  "ExerciseService.generatePracticeSet"
)(function* (
  trainer: TrainerMethods,
  count = DEFAULT_PRACTICE_SET_SIZE,
  options: { readonly afterEvaluationId?: string } = {}
) {
  const allPatterns = yield* listPatterns();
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
  return yield* withPatterns(created);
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
