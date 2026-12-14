// The Portuguese word the interface shows for each term a Learner sees (CONTEXT.md, "Words the
// interface shows"; docs/adr/0048). Screens rebuilt in Caderno grifado (docs/adr/0054) take
// their labels from here.
import type {
  ErrorCategory,
  ExerciseType,
  FindingSeverity,
  MistakeCategory,
  ProficiencyBand,
  TechnicalCategory,
  TextKind,
} from "@grifando/contract";

export const TEXT_KIND_WORDS: Readonly<Record<TextKind, string>> = {
  issue: "Issue",
  other: "Outro",
  prompt: "Prompt",
  "pull-request": "Pull request",
};

/**
 * Where a Learner's text sits, by its Text Kind, as "No seu pull request de hoje" says it (#424):
 * the words before the kind, and the kind, which is English except for a text of other kind.
 */
export const IN_TEXT_KIND_WORDS: Readonly<
  Record<TextKind, readonly [string, string]>
> = {
  issue: ["Na sua", "issue"],
  other: ["No seu", "texto"],
  prompt: ["No seu", "prompt"],
  "pull-request": ["No seu", "pull request"],
};

/**
 * Each Technical Category's word: Portuguese where Portuguese has one, and the name a Brazilian
 * developer says in English otherwise, which `ENGLISH_TECHNICAL_CATEGORIES` lists (#446).
 */
export const TECHNICAL_CATEGORY_WORDS: Readonly<
  Record<TechnicalCategory, string>
> = {
  AI: "IA",
  ALGORITHMS: "Algoritmos",
  ARCHITECTURE: "Arquitetura",
  BACKEND: "Backend",
  CLOUD: "Cloud",
  CODE_REVIEW: "Code Review",
  DATABASES: "Bancos de dados",
  DEVOPS: "DevOps",
  FRONTEND: "Frontend",
  GIT: "Git",
  GITHUB: "GitHub",
  SECURITY: "Segurança",
  SYSTEM_DESIGN: "System Design",
  TESTING: "Testes",
};

export const ENGLISH_TECHNICAL_CATEGORIES: ReadonlySet<TechnicalCategory> =
  new Set<TechnicalCategory>([
    "BACKEND",
    "CLOUD",
    "CODE_REVIEW",
    "DEVOPS",
    "FRONTEND",
    "GIT",
    "GITHUB",
    "SYSTEM_DESIGN",
  ]);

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

export const MISTAKE_CATEGORY_WORDS: Readonly<Record<MistakeCategory, string>> =
  {
    ARTICLES: "Artigos",
    COLLOCATION: "Colocação",
    COUNTABLE_UNCOUNTABLE: "Contável/incontável",
    LITERAL_TRANSLATION: "Tradução literal",
    PREPOSITIONS: "Preposições",
    PRONOUNS: "Pronomes",
    PUNCTUATION: "Pontuação",
    SPELLING: "Ortografia",
    SUBJECT_VERB_AGREEMENT: "Concordância verbal",
    UNNATURAL_PHRASING: "Naturalidade",
    VERB_TENSE: "Tempo verbal",
    VOCABULARY: "Vocabulário",
    WORD_ORDER: "Ordem das palavras",
  };

export const EXERCISE_TYPE_WORDS: Readonly<Record<ExerciseType, string>> = {
  FILL_BLANK: "Complete a lacuna",
  MULTIPLE_CHOICE: "Múltipla escolha",
  REWRITE: "Reescrita",
  TRANSLATION: "Tradução",
};
