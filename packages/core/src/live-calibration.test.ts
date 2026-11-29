import { TEXT_KINDS } from "@grifando/contract";
import { assert, describe, expect, it } from "vitest";

import {
  validateCalibrationBudget,
  validateFixtureAssessment,
  validateFixtureSet,
} from "./live-calibration";
import {
  LIVE_CALIBRATION_FIXTURES,
  LIVE_CALIBRATION_REQUIREMENTS,
} from "./live-calibration-fixtures";
import type { LiveCalibrationFixture } from "./live-calibration-fixtures";
import type { ModelAssessment } from "./model-assessment";
import { ERROR_CATEGORIES } from "./rubric-v1";

describe("live model calibration", () => {
  it("includes previous measured spend in the no-retry budget preflight", () => {
    expect(validateCalibrationBudget(0.565324)).toContain(
      "Calibration preflight exceeds the remaining approved budget"
    );
    expect(validateCalibrationBudget(2)).toContain(
      "Calibration preflight exceeds the remaining approved budget"
    );
    expect(validateCalibrationBudget(1.2)).toContain(
      "Calibration preflight exceeds the remaining approved budget"
    );
    expect(validateCalibrationBudget(Number.NaN)).toContain(
      "Previous calibration spend must be a finite non-negative number"
    );
  });

  it("freezes unique fixtures covering every live requirement, category, and severity", () => {
    const validation = validateFixtureSet(LIVE_CALIBRATION_FIXTURES);
    const categories = new Set(
      LIVE_CALIBRATION_FIXTURES.flatMap(({ expected }) =>
        expected.findings.map(({ category }) => category)
      )
    );
    const severities = new Set(
      LIVE_CALIBRATION_FIXTURES.flatMap(({ expected }) =>
        expected.findings.map(({ severity }) => severity)
      )
    );
    const requirements = new Set(
      LIVE_CALIBRATION_FIXTURES.flatMap(({ requirements: ids }) => ids)
    );

    expect(validation).toEqual([]);
    expect(categories).toEqual(new Set(ERROR_CATEGORIES));
    expect(severities).toEqual(new Set(["Minor", "Moderate", "Major"]));
    expect(requirements).toEqual(new Set(LIVE_CALIBRATION_REQUIREMENTS));
  });

  it("accepts the predeclared spelling outcome with exact UTF-8 byte offsets", () => {
    const fixture = LIVE_CALIBRATION_FIXTURES.find(
      ({ id }) => id === "spelling-minor-a"
    );
    expect(fixture).toBeDefined();
    if (fixture === undefined) {
      return;
    }
    const byteStart = new TextEncoder().encode(
      fixture.writingSample.slice(0, fixture.writingSample.indexOf("tset"))
    ).byteLength;

    expect(
      validateFixtureAssessment(fixture, {
        findings: [
          {
            byteEnd: byteStart + new TextEncoder().encode("tset").byteLength,
            byteStart,
            category: "Spelling",
            correction: "test",
            explanation:
              "A palavra está escrita errado, e a palavra pretendida é clara.",
            originalText: "tset",
            severity: "Minor",
          },
        ],
        nonEnglishSpans: [],
        suggestions: [],
        summary: "Um erro de grafia local precisa de correção.",
      })
    ).toEqual([]);
  });

  it("rejects a changed category, unsafe span, or unexpected suggestion", () => {
    const fixture = LIVE_CALIBRATION_FIXTURES.find(
      ({ id }) => id === "spelling-minor-a"
    );
    expect(fixture).toBeDefined();
    if (fixture === undefined) {
      return;
    }

    const failures = validateFixtureAssessment(fixture, {
      findings: [
        {
          byteEnd: 4,
          byteStart: 0,
          category: "Other",
          correction: "test",
          explanation: "Changed contract.",
          originalText: "nope",
          severity: "Minor",
        },
      ],
      nonEnglishSpans: [],
      suggestions: [
        {
          byteEnd: 6,
          byteStart: 0,
          explanation: "Optional rewrite.",
          originalText: "Review",
        },
      ],
      summary: "Changed assessment.",
    });

    expect(failures).toContain(
      "finding 1 category: expected Spelling, got Other"
    );
    expect(failures).toContain(
      'finding 1 span: bytes do not reproduce originalText "nope"'
    );
    expect(failures).toContain("suggestions: expected 0, got 1");
  });

  it("requires exact non-English bytes and any context suggestion to explain uncertainty", () => {
    const mixed = LIVE_CALIBRATION_FIXTURES.find(
      ({ id }) => id === "mixed-language"
    );
    const context = LIVE_CALIBRATION_FIXTURES.find(
      ({ id }) => id === "context-dependent-alternative"
    );
    expect(mixed).toBeDefined();
    expect(context).toBeDefined();
    if (mixed === undefined || context === undefined) {
      return;
    }

    expect(
      validateFixtureAssessment(mixed, {
        findings: [],
        nonEnglishSpans: [],
        suggestions: [],
        summary: "No errors.",
      })
    ).toContain("non-English spans: expected 1, got 0");

    const mayStart = context.writingSample.indexOf("fast");
    expect(
      validateFixtureAssessment(context, {
        findings: [],
        nonEnglishSpans: [],
        suggestions: [
          {
            alternative: "quick",
            byteEnd: mayStart + 4,
            byteStart: mayStart,
            explanation: "Quick is clearer.",
            originalText: "fast",
          },
        ],
        summary: "One optional alternative.",
      })
    ).toContain(
      "suggestion 1 explanation: must say the original is not confirmed wrong"
    );
  });
});

const fixture = (id: string): LiveCalibrationFixture => {
  const found = LIVE_CALIBRATION_FIXTURES.find(
    (candidate) => candidate.id === id
  );
  assert.isDefined(found, `no frozen fixture ${id}`);
  return found;
};

// The expectation of a fixture that the Judge evaluates, rather than refuses as non-English.
const evaluatedExpectation = (candidate: LiveCalibrationFixture) => {
  const { expected } = candidate;
  if (expected.outcome !== "evaluation") {
    throw new Error(`${candidate.id} is not an evaluated fixture`);
  }
  return expected;
};

// The UTF-8 byte span of the first occurrence of `text` in `source`.
const span = (source: string, text: string) => {
  const index = source.indexOf(text);
  if (index === -1) {
    throw new Error(`no ${text} in the sample`);
  }
  const byteStart = new TextEncoder().encode(source.slice(0, index)).byteLength;
  return {
    byteEnd: byteStart + new TextEncoder().encode(text).byteLength,
    byteStart,
    originalText: text,
  };
};

// The failures of a fixture set apart from what it fails to cover.
const definitionFailures = (fixtures: readonly LiveCalibrationFixture[]) =>
  validateFixtureSet(fixtures).filter(
    (failure) => !failure.startsWith("missing ")
  );

const contextExplanation =
  "O original pode estar correto; *quick* serve se o contexto pedir rapidez.";

const longNonEnglish =
  "Não altere isto porque a equipe precisa revisar cada linha com calma antes de publicar a versão final para todos os usuários.";

describe("validateFixtureAssessment guards", () => {
  it("names a changed severity, original text and correction of a Finding", () => {
    const spelling = fixture("spelling-minor-a");
    const article = fixture("article-minor");

    expect(
      validateFixtureAssessment(spelling, {
        findings: [
          {
            ...span(spelling.writingSample, "fails"),
            category: "Spelling",
            correction: "fail",
            explanation: "Changed.",
            severity: "Major",
          },
        ],
        nonEnglishSpans: [],
        suggestions: [],
        summary: "Changed.",
      })
    ).toEqual([
      "finding 1 severity: expected Minor, got Major",
      'finding 1 originalText: expected "tset", got "fails"',
      'finding 1 correction: expected "test", got "fail"',
    ]);
    expect(
      validateFixtureAssessment(article, {
        findings: [
          {
            ...span(article.writingSample, "update"),
            category: "Article",
            correction: "updates",
            explanation: "Changed.",
            severity: "Minor",
          },
        ],
        nonEnglishSpans: [],
        suggestions: [],
        summary: "Changed.",
      })
    ).toEqual([
      'finding 1 originalText: expected "a" or "a update", got "update"',
      'finding 1 correction: expected "an" or "an update", got "updates"',
    ]);
  });

  it("counts the Findings and compares each expected one at its position", () => {
    const spelling = fixture("spelling-minor-a");
    const tset = {
      ...span(spelling.writingSample, "tset"),
      category: "Spelling" as const,
      correction: "test",
      explanation: "A palavra está escrita errado.",
      severity: "Minor" as const,
    };
    const fails = {
      ...span(spelling.writingSample, "fails"),
      category: "Verb form/tense" as const,
      correction: "failed",
      explanation: "The tense changed.",
      severity: "Minor" as const,
    };
    const assess = (findings: ModelAssessment["findings"]) =>
      validateFixtureAssessment(spelling, {
        findings,
        nonEnglishSpans: [],
        suggestions: [],
        summary: "Assessed.",
      });

    expect(assess([])).toEqual(["findings: expected 1, got 0"]);
    expect(assess([tset, fails])).toEqual(["findings: expected 1, got 2"]);
    expect(assess([fails, tset])).toEqual([
      "findings: expected 1, got 2",
      "finding 1 category: expected Spelling, got Verb form/tense",
      'finding 1 originalText: expected "tset", got "fails"',
      'finding 1 correction: expected "test", got "failed"',
    ]);
  });

  it("checks context suggestions: their count, alternative, original text and explanation", () => {
    const context = fixture("context-dependent-alternative");
    const correct = fixture("correct-english");
    const fast = span(context.writingSample, "fast");
    const assess = (suggestions: ModelAssessment["suggestions"]) =>
      validateFixtureAssessment(context, {
        findings: [],
        nonEnglishSpans: [],
        suggestions,
        summary: "One optional alternative.",
      });
    const valid = {
      ...fast,
      alternative: "quick",
      explanation: contextExplanation,
    };

    expect(assess([])).toEqual([]);
    expect(assess([valid])).toEqual([]);
    expect(assess([{ ...valid, explanation: "Quick is shorter." }])).toEqual([
      "suggestion 1 explanation: must say the original is not confirmed wrong",
      "suggestion 1 explanation: must identify the missing context",
    ]);
    expect(assess([{ ...valid, alternative: "rapid" }])).toEqual([
      "suggestion 1 alternative: unexpected value",
    ]);
    expect(assess([{ ...fast, explanation: contextExplanation }])).toEqual([
      "suggestion 1 alternative: unexpected value",
    ]);
    expect(assess([valid, valid])).toEqual([
      "suggestions: expected at most 1, got 2",
    ]);
    expect(
      validateFixtureAssessment(
        {
          ...correct,
          expected: {
            ...evaluatedExpectation(correct),
            suggestions: [
              {
                originalText: ["test"],
                requireMissingContext: true,
                requireNonErrorLabel: true,
              },
            ],
          },
        },
        {
          findings: [],
          nonEnglishSpans: [],
          suggestions: [
            {
              ...span(correct.writingSample, "fails"),
              explanation: contextExplanation,
            },
          ],
          summary: "One optional alternative.",
        }
      )
    ).toEqual(['suggestion 1 originalText: expected "test", got "fails"']);
  });

  it("refuses feedback on Protected Technical Content, overlapping Findings, Findings on non-English text and no-op corrections", () => {
    const fenced = fixture("protected-fenced-code");
    const spelling = fixture("spelling-minor-a");
    const mixed = fixture("mixed-language");
    const nonEnglish = span(mixed.writingSample, "Não altere isto.");

    expect(
      validateFixtureAssessment(fenced, {
        findings: [
          {
            ...span(fenced.writingSample, "are"),
            category: "Grammar/syntax",
            correction: "is",
            explanation: "Agreement.",
            severity: "Minor",
          },
        ],
        nonEnglishSpans: [],
        suggestions: [],
        summary: "Assessed.",
      })
    ).toEqual([
      "findings: expected 0, got 1",
      "feedback overlaps Protected Technical Content",
    ]);
    expect(
      validateFixtureAssessment(spelling, {
        findings: [
          {
            ...span(spelling.writingSample, "tset"),
            category: "Spelling",
            correction: "test",
            explanation: "A palavra está escrita errado.",
            severity: "Minor",
          },
          {
            ...span(spelling.writingSample, "tset fails"),
            category: "Spelling",
            correction: "tset fails",
            explanation: "Unchanged.",
            severity: "Minor",
          },
        ],
        nonEnglishSpans: [],
        suggestions: [],
        summary: "Assessed.",
      })
    ).toEqual([
      "findings: expected 1, got 2",
      "findings overlap",
      "a Finding contains a no-op correction",
    ]);
    expect(
      validateFixtureAssessment(mixed, {
        findings: [
          {
            ...span(mixed.writingSample, "teh"),
            category: "Spelling",
            correction: "the",
            explanation: "A palavra está escrita errado.",
            severity: "Minor",
          },
          {
            ...span(mixed.writingSample, "altere"),
            category: "Spelling",
            correction: "altera",
            explanation: "Changed.",
            severity: "Minor",
          },
        ],
        nonEnglishSpans: [nonEnglish],
        suggestions: [],
        summary: "Assessed.",
      })
    ).toEqual([
      "findings: expected 1, got 2",
      "a Finding overlaps non-English text",
    ]);
  });

  it("names a non-English span whose bytes differ from the declared one", () => {
    const mixed = fixture("mixed-language");

    expect(
      validateFixtureAssessment(mixed, {
        findings: [
          {
            ...span(mixed.writingSample, "teh"),
            category: "Spelling",
            correction: "the",
            explanation: "A palavra está escrita errado.",
            severity: "Minor",
          },
        ],
        nonEnglishSpans: [span(mixed.writingSample, "altere isto.")],
        suggestions: [],
        summary: "Assessed.",
      })
    ).toEqual(["non-English span 1: expected exact UTF-8 bytes"]);
  });
});

describe("validateFixtureSet guards", () => {
  it("names duplicate, unstable and blank fixtures, a consistency fixture without exactly one Finding and a non-English span that is not unique", () => {
    const correct = fixture("correct-english");
    const allNonEnglish = fixture("all-non-english");

    expect(
      definitionFailures([
        correct,
        correct,
        { ...correct, id: "Correct_English" },
        { ...correct, id: "blank-sample", writingSample: "   " },
        {
          ...correct,
          consistencyRepetitions: 2,
          id: "repeated-without-finding",
        },
        {
          ...allNonEnglish,
          id: "repeated-span",
          writingSample: "Olá mundo. Olá mundo.",
        },
      ])
    ).toEqual([
      "duplicate fixture id: correct-english",
      "unstable fixture id: Correct_English",
      "empty fixture: blank-sample",
      "consistency fixture must declare exactly one Finding: repeated-without-finding",
      "non-English span is not unique: repeated-span",
    ]);
  });

  it("throws when an evaluated fixture declares a non-English span that is not unique", () => {
    const mixed = fixture("mixed-language");

    expect(() =>
      validateFixtureSet([
        {
          ...mixed,
          id: "repeated-mixed",
          writingSample:
            "Please fix teh text.\nNão altere isto. Não altere isto.",
        },
      ])
    ).toThrow(
      'Frozen expected span must occur exactly once: "Não altere isto."'
    );
  });

  it("derives score and band from English words only, outside non-English and protected text", () => {
    const mixed = fixture("mixed-language");
    const longExcluded: LiveCalibrationFixture = {
      ...mixed,
      expected: {
        ...evaluatedExpectation(mixed),
        nonEnglishSpans: [longNonEnglish],
      },
      id: "long-excluded-spans",
      writingSample: `Please fix teh text.\n${longNonEnglish}\n\`\`\`txt\nThis block are broken and it stay outside the count because every word in protected technical content is excluded from scoring.\n\`\`\``,
    };

    expect(definitionFailures([longExcluded])).toEqual([]);
    expect(
      definitionFailures([
        {
          ...longExcluded,
          expected: { ...evaluatedExpectation(longExcluded), score: 94 },
          id: "every-word-counted",
        },
      ])
    ).toEqual(["score mismatch: every-word-counted expected 94, derived 85"]);
  });

  it("names a score and band that the rubric does not derive", () => {
    const spelling = fixture("spelling-minor-a");

    expect(
      definitionFailures([
        {
          ...spelling,
          expected: {
            ...evaluatedExpectation(spelling),
            band: "Clear",
            score: 90,
          },
          id: "wrong-score",
        },
      ])
    ).toEqual([
      "score mismatch: wrong-score expected 90, derived 85",
      "band mismatch: wrong-score expected Clear, derived Natural",
    ]);
  });

  it("names every category, repeated consistency case, severity and requirement the set misses", () => {
    expect(validateFixtureSet([])).toEqual([
      ...ERROR_CATEGORIES.flatMap((category) => [
        `missing category: ${category}`,
        `missing repeated consistency case: ${category}`,
      ]),
      "missing severity: Minor",
      "missing severity: Moderate",
      "missing severity: Major",
      ...LIVE_CALIBRATION_REQUIREMENTS.map(
        (requirement) => `missing requirement: ${requirement}`
      ),
      ...TEXT_KINDS.map((textKind) => `missing text kind: ${textKind}`),
    ]);
    expect(
      validateFixtureSet(
        LIVE_CALIBRATION_FIXTURES.map(
          ({ consistencyRepetitions: _repetitions, ...unrepeated }) =>
            unrepeated
        )
      )
    ).toEqual(
      ERROR_CATEGORIES.map(
        (category) => `missing repeated consistency case: ${category}`
      )
    );
  });
});

describe("Rubric Version 2-provisional calibration (#382)", () => {
  const context = fixture("context-dependent-alternative");
  const fast = span(context.writingSample, "fast");
  const assess = (
    explanation: string,
    summary = "Uma alternativa opcional, sem erro confirmado."
  ) =>
    validateFixtureAssessment(context, {
      findings: [],
      nonEnglishSpans: [],
      suggestions: [{ ...fast, alternative: "quick", explanation }],
      summary,
    });

  it("reads the non-error label and the missing context in the Portuguese the Judge writes", () => {
    expect(
      assess(
        "O original não está confirmado como errado: *quick* só é melhor se a intenção for falar de velocidade."
      )
    ).toEqual([]);
    expect(
      assess(
        'Não é erro. Depende do contexto: "quick" combina se você quis dizer rápido de fazer.'
      )
    ).toEqual([]);
    expect(assess("*Quick* é mais curto.")).toEqual([
      "suggestion 1 explanation: must say the original is not confirmed wrong",
      "suggestion 1 explanation: must identify the missing context",
    ]);
  });

  it("fails an explanation or a summary written in English, the language rule of 2-provisional (QR-06)", () => {
    expect(
      assess(
        "The original is not wrong; quick suits the context if speed is the intent."
      )
    ).toEqual(["suggestion 1 explanation: must be in Brazilian Portuguese"]);
    expect(
      assess(
        "O original não está errado; depende do contexto.",
        "One optional alternative that the writer may take."
      )
    ).toEqual(["summary: must be in Brazilian Portuguese"]);
    // English quoted inside a Portuguese explanation is the example, not its language.
    expect(
      assess(
        'O original não está errado: "the fast path" e "the quick path" dependem do contexto.'
      )
    ).toEqual([]);
  });

  it("gives every fixture the Text Kind it is judged as, and covers every kind", () => {
    expect(
      new Set(LIVE_CALIBRATION_FIXTURES.map(({ textKind }) => textKind))
    ).toEqual(new Set(TEXT_KINDS));
    expect(
      validateFixtureSet(
        LIVE_CALIBRATION_FIXTURES.filter(({ textKind }) => textKind !== "issue")
      )
    ).toContain("missing text kind: issue");
    expect(LIVE_CALIBRATION_REQUIREMENTS).toContain("TK-10");
  });

  it("pins the kind context: fragments and structure that are normal for a kind are no Findings, real errors still are", () => {
    const prompt = fixture("prompt-terse-instructions");
    const pullRequest = fixture("pull-request-structure");
    const issue = fixture("issue-problem-statement");

    expect([prompt.textKind, pullRequest.textKind, issue.textKind]).toEqual([
      "prompt",
      "pull-request",
      "issue",
    ]);
    expect(prompt.expected.findings).toEqual([
      expect.objectContaining({ category: "Spelling", originalText: ["tset"] }),
    ]);
    expect(pullRequest.expected.findings).toEqual([]);
    expect(issue.expected.findings).toEqual([]);
    expect(validateFixtureSet([prompt, pullRequest, issue])).not.toContainEqual(
      expect.stringMatching(/mismatch|duplicate|unstable|empty/u)
    );
  });
});
