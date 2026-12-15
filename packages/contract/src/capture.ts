// Captured Prompts: the prompts a Learner types into a coding agent, which the agent's hook sends
// to the local profile as they are typed, and which wait until the Learner evaluates them or sets
// them aside (docs/adr/0056, docs/adr/0057). Isomorphic.
import { Schema } from "effect";

/** The coding agents whose hook sends prompts. */
export const CAPTURE_AGENTS = ["claude-code", "codex", "antigravity"] as const;
export const CaptureAgent = Schema.Literals(CAPTURE_AGENTS);
export type CaptureAgent = typeof CaptureAgent.Type;

/** A prompt's language, from the function words only one of English and Portuguese uses. */
export const PROMPT_LANGUAGES = ["en", "mixed", "pt", "unknown"] as const;
export const PromptLanguage = Schema.Literals(PROMPT_LANGUAGES);
export type PromptLanguage = typeof PromptLanguage.Type;

/**
 * The body of `POST /api/captured-prompts`: one prompt as an agent's hook saw it, and when it was
 * typed, as an ISO instant, when the hook held it while Grifando was not running.
 */
export const CapturedPromptSubmission = Schema.Struct({
  agent: CaptureAgent,
  text: Schema.String,
  writtenAt: Schema.optionalKey(Schema.String),
});
export type CapturedPromptSubmission = typeof CapturedPromptSubmission.Type;

/** Whether a submitted prompt joined the list: a command or a few words do not. */
export const CapturedPromptReceipt = Schema.Struct({
  captured: Schema.Boolean,
});
export type CapturedPromptReceipt = typeof CapturedPromptReceipt.Type;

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
 * What `GET /api/captured-prompts` answers: how many prompts wait in each language, the newest
 * waiting prompts, newest first, and the Suggested Prompts, most worth evaluating first
 * (docs/adr/0059), which may also be among the newest.
 */
export const CapturedPrompts = Schema.Struct({
  counts: Schema.Struct({
    en: Schema.Int,
    mixed: Schema.Int,
    pt: Schema.Int,
    unknown: Schema.Int,
  }),
  prompts: Schema.Array(CapturedPrompt),
  suggested: Schema.Array(CapturedPrompt),
});
export type CapturedPrompts = typeof CapturedPrompts.Type;
