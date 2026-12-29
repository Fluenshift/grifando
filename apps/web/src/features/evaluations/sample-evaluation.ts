// The example a Learner sees before setting a provider (#497): one ready Evaluation, written by
// hand and never stored, so no model runs and History and Progress never hold it. Its Score and
// band follow the Rubric, which its test checks.
import type { Evaluation } from "@grifando/contract";

export const SAMPLE_EVALUATION: Evaluation = {
  band: "Understandable",
  correctedText:
    "This pull request fixes the login bug that happened when the session expired. The new middleware depends on the token service, so please review that part carefully. I did some tests on my machine and everything works.",
  evaluatedAt: "2026-12-29T12:00:00.000Z",
  evaluatedEnglishWordCount: 37,
  findings: [
    {
      category: "Verb form/tense",
      correction: "happened",
      explanation:
        'O bug aconteceu no passado, como "expired" na mesma frase: o verbo vai para o passado.',
      originalText: "happen",
      severity: "Moderate",
    },
    {
      category: "Preposition",
      correction: "depends on",
      explanation:
        '"Depender de" em inglês é "depend on". O "of" vem do português.',
      originalText: "depends of",
      severity: "Minor",
    },
    {
      category: "Word choice",
      correction: "did some tests",
      explanation: 'Com "tests", o inglês usa "do" ou "run", e não "make".',
      originalText: "made some tests",
      severity: "Minor",
    },
  ],
  id: "example",
  model: "example",
  originalText:
    "This pull request fixes the login bug that happen when the session expired. The new middleware depends of the token service, so please review that part carefully. I made some tests on my machine and everything works.",
  provider: "example",
  rubricVersion: "2-provisional",
  score: 65,
  suggestions: [
    {
      alternative: "I tested it locally and everything works.",
      explanation:
        "Está certo, mas em pull requests é comum dizer isto de forma mais curta.",
      originalText: "on my machine",
    },
  ],
  summary:
    "O texto é fácil de entender. Os três erros são comuns para quem fala português: tempo verbal, preposição e escolha de palavra.",
  textKind: "pull-request",
};
