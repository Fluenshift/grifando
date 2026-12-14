// The capture hook (docs/adr/0057, #459): what each coding agent runs on every prompt, the way
// WakaTime's plugins hand events to `wakatime-cli`. It reads the agent's `UserPromptSubmit` event,
// sends the prompt to the Grifando the Learner runs, and keeps it in a local queue when Grifando
// does not answer, to send before the next prompt. Plain Node and the contract's types only, so it
// starts fast on every prompt; it never prints, and its caller always exits 0, since Claude Code
// adds a hook's output to the prompt and blocks the prompt on exit code 2.
import type {
  CaptureAgent,
  CapturedPromptSubmission,
} from "@grifando/contract";

/** What sending one prompt to Grifando came to. */
export type Delivery = "delivered" | "rejected" | "unreachable";

export interface QueuedSubmission {
  readonly name: string;
  readonly submission: CapturedPromptSubmission;
}

/** The prompts kept while Grifando did not answer, oldest first. */
export interface HookQueue {
  readonly add: (submission: CapturedPromptSubmission) => Promise<void>;
  readonly entries: () => Promise<readonly QueuedSubmission[]>;
  readonly remove: (entry: QueuedSubmission) => Promise<void>;
}

/** The prompt a `UserPromptSubmit` event carries, or nothing. */
export const promptOf = (_event: string): string | undefined => undefined;

/** Runs the hook for one event: the queue first, then the prompt. */
export const runHook = async (_hook: {
  readonly agent: CaptureAgent;
  readonly event: string;
  readonly now: () => Date;
  readonly queue: HookQueue;
  readonly send: (submission: CapturedPromptSubmission) => Promise<Delivery>;
}): Promise<void> => {
  await Promise.resolve();
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** An agent's settings with the capture hook on each prompt, replacing an earlier one. */
export const withCaptureHook = (
  settings: Record<string, unknown>,
  _command: string
): Record<string, unknown> => ({ ...settings });

/** An agent's settings without the capture hook, every other hook kept. */
export const withoutCaptureHook = (
  settings: Record<string, unknown>
): Record<string, unknown> => (isRecord(settings) ? { ...settings } : {});
