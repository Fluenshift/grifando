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

const isRecord = (value: unknown): value is Record<string, unknown> =>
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

// Sends the queued prompts in order and forgets each one Grifando took or refused; answers
// whether Grifando could still be reached after the last one tried.
const flush = async (
  queue: HookQueue,
  send: Send,
  entries: readonly QueuedSubmission[]
): Promise<boolean> => {
  const [first, ...rest] = entries;
  if (first === undefined) {
    return true;
  }
  const delivery = await send(first.submission);
  if (delivery === "unreachable") {
    return false;
  }
  await queue.remove(first);
  return flush(queue, send, rest);
};

/**
 * Runs the hook for one event: the queue first, oldest first, then the event's prompt, dated now;
 * a prompt Grifando cannot take now joins the queue, behind those still waiting.
 */
export const runHook = async ({
  agent,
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
  const reachable = await flush(queue, send, await queue.entries());
  const text = promptOf(event);
  if (text === undefined) {
    return;
  }
  const submission: CapturedPromptSubmission = {
    agent,
    text,
    writtenAt: now().toISOString(),
  };
  const delivery = reachable ? await send(submission) : "unreachable";
  if (delivery === "unreachable") {
    await queue.add(submission);
  }
};

// The mark of the capture hook among an agent's hooks: the command names its file.
const MARK = "grifando-hook";

const isCaptureHook = (group: unknown) =>
  isRecord(group) &&
  Array.isArray(group.hooks) &&
  group.hooks.some(
    (hook) =>
      isRecord(hook) &&
      typeof hook.command === "string" &&
      hook.command.includes(MARK)
  );

const hooksOf = (settings: Record<string, unknown>) =>
  isRecord(settings.hooks) ? settings.hooks : {};

const promptHooksOf = (hooks: Record<string, unknown>): readonly unknown[] =>
  Array.isArray(hooks.UserPromptSubmit) ? hooks.UserPromptSubmit : [];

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
        ...promptHooksOf(hooks).filter((group) => !isCaptureHook(group)),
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
  const kept = promptHooksOf(hooksOf(settings)).filter(
    (group) => !isCaptureHook(group)
  );
  const hooks =
    kept.length === 0
      ? otherEvents
      : { ...otherEvents, UserPromptSubmit: kept };
  return Object.keys(hooks).length === 0 ? rest : { ...rest, hooks };
};
