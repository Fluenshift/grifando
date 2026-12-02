// The Portuguese word the interface shows for each term a Learner sees (CONTEXT.md, "Words the
// interface shows"; docs/adr/0048). Screens rebuilt in Caderno grifado (docs/adr/0054) take
// their labels from here.
import type {
  ErrorCategory,
  FindingSeverity,
  ProficiencyBand,
  TextKind,
} from "@grifando/contract";

export const TEXT_KIND_WORDS: Readonly<Record<TextKind, string>> = {
  issue: "Issue",
  other: "Outro",
  prompt: "Prompt",
  "pull-request": "Pull request",
};

export const ERROR_CATEGORY_WORDS: Readonly<Record<ErrorCategory, string>> = {
  Article: "Artigo",
  Clarity: "Clareza",
  "Grammar/syntax": "Gramática/sintaxe",
  Other: "Outro",
  Preposition: "Preposição",
  "Punctuation/capitalization": "Pontuação/maiúsculas",
  Spelling: "Ortografia",
  "Verb form/tense": "Forma/tempo verbal",
  "Word choice": "Escolha de palavra",
};

export const FINDING_SEVERITY_WORDS: Readonly<Record<FindingSeverity, string>> =
  {
    Major: "Grave",
    Minor: "Leve",
    Moderate: "Moderada",
  };

export const PROFICIENCY_BAND_WORDS: Readonly<Record<ProficiencyBand, string>> =
  {
    Clear: "Claro",
    "Needs revision": "Precisa de revisão",
    Natural: "Natural",
    Understandable: "Compreensível",
  };
