// One entry of a coding agent's own history as a Captured Prompt (docs/adr/0056): what the
// Learner typed, without slash commands, shell or memory lines, pasted text or images.
// Isomorphic.
import type { CaptureAgent } from "@grifando/contract";

export interface TypedPrompt {
  readonly text: string;
  readonly writtenAt: Date;
}

/** The prompt one line of `agent`'s history holds, or nothing when it holds no typed prompt. */
export const typedPromptOf = (
  _agent: CaptureAgent,
  _line: string
): TypedPrompt | undefined => undefined;
