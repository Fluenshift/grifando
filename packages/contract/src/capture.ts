// Captured Prompts: the prompts a Learner typed into a coding agent, which the local profile
// takes from the agent's own history and keeps until the Learner evaluates them or sets them
// aside (docs/adr/0056). Isomorphic.
import { Schema } from "effect";

/** The coding agents whose histories the local profile reads. */
export const CAPTURE_AGENTS = ["claude-code", "codex", "antigravity"] as const;
export const CaptureAgent = Schema.Literals(CAPTURE_AGENTS);
export type CaptureAgent = typeof CaptureAgent.Type;

/** A prompt's language, from the function words only one of English and Portuguese uses. */
export const PROMPT_LANGUAGES = ["en", "mixed", "pt", "unknown"] as const;
export const PromptLanguage = Schema.Literals(PROMPT_LANGUAGES);
export type PromptLanguage = typeof PromptLanguage.Type;

/** A Captured Prompt still waiting for the Learner. */
export const CapturedPrompt = Schema.Struct({
  agent: CaptureAgent,
  id: Schema.String,
  language: PromptLanguage,
  text: Schema.String,
  /** When the Learner typed it, as an ISO instant. */
  writtenAt: Schema.String,
});
export type CapturedPrompt = typeof CapturedPrompt.Type;

/**
 * Whether the server reads an agent's history: off until the Learner names its file, unreadable
 * when the file it names cannot be read.
 */
export const CaptureAgentState = Schema.Struct({
  agent: CaptureAgent,
  state: Schema.Literals(["off", "ready", "unreadable"]),
});
export type CaptureAgentState = typeof CaptureAgentState.Type;

/**
 * What `GET /api/captured-prompts` answers: each agent's state, how many prompts wait in each
 * language, and the newest waiting prompts, newest first.
 */
export const CapturedPrompts = Schema.Struct({
  agents: Schema.Array(CaptureAgentState),
  counts: Schema.Struct({
    en: Schema.Int,
    mixed: Schema.Int,
    pt: Schema.Int,
    unknown: Schema.Int,
  }),
  prompts: Schema.Array(CapturedPrompt),
});
export type CapturedPrompts = typeof CapturedPrompts.Type;
