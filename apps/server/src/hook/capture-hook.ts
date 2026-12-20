// The capture hook (docs/adr/0057, #459): what each coding agent runs on every prompt, the way
// WakaTime's plugins hand events to `wakatime-cli`. It reads the agent's `UserPromptSubmit` event,
// sends the prompt to the Grifando the Learner runs, and keeps it in a local queue when Grifando
// does not answer, to send before the next prompt. Plain Node, the contract's types and core's
// credential check only, so it starts fast on every prompt; it never prints, and its caller
// always exits 0, since Claude Code adds a hook's output to the prompt and blocks the prompt on
// exit code 2.
import type {
  CaptureAgent,
  CapturedPromptSubmission,
} from "@grifando/contract";
import { carriesCredential } from "@grifando/core/credential";

/**
 * What sending one prompt to Grifando came to: taken; refused for good, so dropped; refused for
 * now, by an error a later try may not meet (#493), so kept while the queue moves on; or no answer.
 */
export type Delivery = "delivered" | "rejected" | "failed" | "unreachable";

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

/** Whether a value parsed from JSON is an object, neither null nor an array. */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** The prompt a `UserPromptSubmit` event carries, or nothing. */
export const promptOf = (event: string): string | undefined => {
  const value = parsed(event);
  return isRecord(value) && typeof value.prompt === "string"
    ? value.prompt
    : undefined;
};

type Send = (submission: CapturedPromptSubmission) => Promise<Delivery>;

interface DrainLimits {
  readonly budgetMilliseconds: number;
  readonly clock: () => number;
  readonly start: number;
}

// Sends the queued prompts in order, within the time budget: it forgets each one Grifando took or
// refused for good, keeps each one Grifando failed on for now (#493), and stops at the first that
// gets no answer. No prompt goes for its age (docs/adr/0059).
const drain = async (
  queue: HookQueue,
  send: Send,
  entries: readonly QueuedSubmission[],
  limits: DrainLimits
): Promise<void> => {
  const [first, ...rest] = entries;
  if (
    first === undefined ||
    limits.clock() - limits.start >= limits.budgetMilliseconds
  ) {
    return;
  }
  const delivery = await send(first.submission);
  if (delivery === "unreachable") {
    return;
  }
  // A failed prompt stays for the next run, and does not hold back the ones behind it.
  if (delivery !== "failed") {
    await queue.remove(first);
  }
  await drain(queue, send, rest, limits);
};

/**
 * Runs the hook for one event: its prompt, dated now, joins the queue first, so that an agent
 * that kills the hook loses nothing, unless it holds a credential, which never reaches the
 * queue's file (#469); then the queue goes to Grifando, oldest first, within the time budget,
 * and what is left waits for the next prompt.
 */
export const runHook = async ({
  agent,
  budgetMilliseconds,
  clock,
  event,
  now,
  queue,
  send,
}: {
  readonly agent: CaptureAgent;
  /** How long the queue may take to send, by `clock`, before the rest waits for the next prompt. */
  readonly budgetMilliseconds: number;
  /** Milliseconds, for the budget. */
  readonly clock: () => number;
  readonly event: string;
  readonly now: () => Date;
  readonly queue: HookQueue;
  readonly send: Send;
}): Promise<void> => {
  const moment = now();
  const text = promptOf(event);
  if (text !== undefined && !carriesCredential(text)) {
    await queue.add({ agent, text, writtenAt: moment.toISOString() });
  }
  await drain(queue, send, await queue.entries(), {
    budgetMilliseconds,
    clock,
    start: clock(),
  });
};

// The mark of the capture hook among an agent's hooks: the command names its file.
const MARK = "grifando-hook";

const isCaptureCommand = (hook: unknown) =>
  isRecord(hook) &&
  typeof hook.command === "string" &&
  hook.command.includes(MARK);

// A group of hooks without Grifando's, gone when nothing else was in it.
const withoutCaptureCommand = (group: unknown): unknown[] => {
  if (!isRecord(group) || !Array.isArray(group.hooks)) {
    return [group];
  }
  const kept = group.hooks.filter((hook) => !isCaptureCommand(hook));
  if (kept.length === group.hooks.length) {
    return [group];
  }
  return kept.length === 0 ? [] : [{ ...group, hooks: kept }];
};

const hooksOf = (settings: Record<string, unknown>) =>
  isRecord(settings.hooks) ? settings.hooks : {};

const promptHooksOf = (hooks: Record<string, unknown>): readonly unknown[] =>
  Array.isArray(hooks.UserPromptSubmit) ? hooks.UserPromptSubmit : [];

/** Whether an agent's settings already run the capture hook on each prompt. */
export const holdsCaptureHook = (settings: Record<string, unknown>): boolean =>
  promptHooksOf(hooksOf(settings)).some(
    (group) =>
      isRecord(group) &&
      Array.isArray(group.hooks) &&
      group.hooks.some(isCaptureCommand)
  );

/** An agent's settings with the capture hook on each prompt, replacing an earlier one. */
export const withCaptureHook = (
  settings: Record<string, unknown>,
  command: string
): Record<string, unknown> => {
  const hooks = hooksOf(settings);
  return {
    ...settings,
    hooks: {
      ...hooks,
      UserPromptSubmit: [
        ...promptHooksOf(hooks).flatMap(withoutCaptureCommand),
        { hooks: [{ command, timeout: 5, type: "command" }] },
      ],
    },
  };
};

/**
 * An agent's settings without the capture hook, every other hook kept; an event, or the hooks,
 * left with nothing go too.
 */
export const withoutCaptureHook = (
  settings: Record<string, unknown>
): Record<string, unknown> => {
  const { hooks: _hooks, ...rest } = settings;
  const { UserPromptSubmit: _prompts, ...otherEvents } = hooksOf(settings);
  const kept = promptHooksOf(hooksOf(settings)).flatMap(withoutCaptureCommand);
  const hooks =
    kept.length === 0
      ? otherEvents
      : { ...otherEvents, UserPromptSubmit: kept };
  return Object.keys(hooks).length === 0 ? rest : { ...rest, hooks };
};
