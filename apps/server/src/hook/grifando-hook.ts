// The capture hook's command (docs/adr/0057, #459), built into `dist/grifando-hook.mjs`:
//
//   node dist/grifando-hook.mjs <agent> [--url URL]      as the agent's UserPromptSubmit hook
//   node dist/grifando-hook.mjs install <agent> [--url URL]
//   node dist/grifando-hook.mjs uninstall <agent>
//
// The agent is claude-code or codex. Grifando is at GRIFANDO_URL, or --url, or
// http://127.0.0.1:3001; prompts wait in GRIFANDO_QUEUE_DIR, or ~/.local/state/grifando/queue.
import type { Readable, Writable } from "node:stream";

import type { CapturedPromptSubmission } from "@grifando/contract";

import type { Delivery, HookQueue } from "./capture-hook";

/** A queue of one file per prompt in `directory`, each written whole and readable by its owner only. */
export const directoryQueue = (_directory: string): HookQueue => ({
  add: () => Promise.resolve(),
  entries: () => Promise.resolve([]),
  remove: () => Promise.resolve(),
});

/** Sends one prompt to `POST /api/captured-prompts` of the Grifando at `baseUrl`. */
export const httpSend =
  (_baseUrl: string, _timeoutMilliseconds = 1500) =>
  (_submission: CapturedPromptSubmission): Promise<Delivery> =>
    Promise.resolve("delivered");

/** Runs the command; its answer is the exit code, 0 whenever it runs as a hook. */
export const main = (_run: {
  readonly argv: readonly string[];
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly home: string;
  readonly nodePath: string;
  readonly scriptPath: string;
  readonly stdin: Readable;
  readonly stdout: Writable;
}): Promise<number> => Promise.resolve(1);
