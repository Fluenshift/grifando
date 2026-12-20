// The capture hook's command (docs/adr/0057, #459), built into `dist/grifando-hook.mjs`:
//
//   node dist/grifando-hook.mjs <agent> [--url URL] [--queue DIR]   as the agent's prompt hook
//   node dist/grifando-hook.mjs install <agent> [--url URL]
//   node dist/grifando-hook.mjs uninstall <agent>
//
// The agent is claude-code or codex. Grifando is at --url, or http://127.0.0.1:3001; prompts wait
// in --queue, or ~/.local/state/grifando/queue. It reads no environment variable (only
// packages/env may), so the installer writes --url into the agent's command.
// As a hook it prints nothing and exits 0 whatever happens: Claude Code adds a hook's output to
// the prompt and blocks the prompt on exit code 2. No prompt text is ever written but to the
// queue, which only its owner reads.
import { homedir } from "node:os";
import type { Readable } from "node:stream";
import { text } from "node:stream/consumers";

import type { CapturedPromptSubmission } from "@grifando/contract";

import { isRecord, runHook } from "./capture-hook";
import type { Delivery } from "./capture-hook";
import { configureHook, DEFAULT_URL, optionOf } from "./hook-installer";
import type { InstallRun } from "./hook-installer";
import { directoryQueue, isAgent, queueDirectoryOf } from "./hook-queue";

// Answers that no retry changes: a malformed or too large prompt.
const REFUSED = new Set([400, 413, 422]);

// Answers a later try may not meet (#493): a server failing for a moment (PGlite still
// migrating, a bad upgrade) or refusing the hook's host or origin, as after a `--url` it does
// not expect. The prompt is kept, since dropping it on either would empty the queue.
const FAILED = new Set([403, 500]);

// Grifando's receipt, which tells it apart from another program that took the port.
const isReceipt = (body: unknown) =>
  isRecord(body) && typeof body.captured === "boolean";

/** Sends one prompt to `POST /api/captured-prompts` of the Grifando at `baseUrl`. */
export const httpSend =
  (baseUrl: string, timeoutMilliseconds = 1500) =>
  async (submission: CapturedPromptSubmission): Promise<Delivery> => {
    try {
      const response = await fetch(new URL("/api/captured-prompts", baseUrl), {
        body: JSON.stringify(submission),
        headers: { "content-type": "application/json" },
        method: "POST",
        signal: AbortSignal.timeout(timeoutMilliseconds),
      });
      const body: unknown = await response.json().catch(() => null);
      if (response.ok) {
        return isReceipt(body) ? "delivered" : "unreachable";
      }
      if (REFUSED.has(response.status)) {
        return "rejected";
      }
      return FAILED.has(response.status) ? "failed" : "unreachable";
    } catch {
      return "unreachable";
    }
  };

// As a hook, the command's own file is the hook's file that the agent's settings name.
interface Run extends InstallRun {
  readonly stdin: Readable;
}

/** Runs the command; its answer is the exit code, 0 whenever it runs as a hook. */
export const main = async (run: Run): Promise<number> => {
  const [first, second] = run.argv;
  if (first === "install" || first === "uninstall") {
    return configureHook(first, second, run);
  }
  try {
    const event = await text(run.stdin);
    if (isAgent(first)) {
      await runHook({
        agent: first,
        budgetMilliseconds: 1500,
        clock: () => performance.now(),
        event,
        now: () => new Date(),
        queue: directoryQueue(
          optionOf(run.argv, "--queue") ?? queueDirectoryOf(run.home)
        ),
        send: httpSend(optionOf(run.argv, "--url") ?? DEFAULT_URL),
      });
    }
  } catch {
    // A hook never stands in the agent's way: whatever failed, the prompt goes on.
  }
  return 0;
};

if (import.meta.main) {
  // Exits as soon as the hook is done: a connection still pending past its deadline must not
  // keep the agent waiting.
  process.exit(
    await main({
      argv: process.argv.slice(2),
      home: homedir(),
      nodePath: process.execPath,
      scriptPath: import.meta.filename,
      stdin: process.stdin,
      stdout: process.stdout,
    })
  );
}
