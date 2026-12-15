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
import { randomUUID } from "node:crypto";
import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import type { Readable, Writable } from "node:stream";
import { text } from "node:stream/consumers";

import type {
  CaptureAgent,
  CapturedPromptSubmission,
} from "@grifando/contract";

import { runHook, withCaptureHook, withoutCaptureHook } from "./capture-hook";
import type { Delivery, HookQueue, QueuedSubmission } from "./capture-hook";

const DEFAULT_URL = "http://127.0.0.1:3001";

// The agents a hook runs in, and where each keeps the hooks it runs.
const SETTINGS_FILES: Readonly<Record<string, readonly string[]>> = {
  "claude-code": [".claude", "settings.json"],
  codex: [".codex", "hooks.json"],
};

const isAgent = (value: string | undefined): value is CaptureAgent =>
  value === "claude-code" || value === "codex" || value === "antigravity";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const queuedOf = (name: string, content: string): QueuedSubmission[] => {
  try {
    const value: unknown = JSON.parse(content);
    return isRecord(value) &&
      isAgent(typeof value.agent === "string" ? value.agent : undefined) &&
      typeof value.text === "string"
      ? [
          {
            name,
            submission: {
              agent: value.agent as CaptureAgent,
              text: value.text,
              ...(typeof value.writtenAt === "string"
                ? { writtenAt: value.writtenAt }
                : {}),
            },
          },
        ]
      : [];
  } catch {
    return [];
  }
};

/** A queue of one file per prompt in `directory`, each written whole and readable by its owner only. */
export const directoryQueue = (directory: string): HookQueue => ({
  add: async (submission) => {
    await mkdir(directory, { mode: 0o700, recursive: true });
    const name = `${String(Date.now()).padStart(15, "0")}-${randomUUID()}.json`;
    const partial = path.join(directory, `.${name}.partial`);
    await writeFile(partial, JSON.stringify(submission), { mode: 0o600 });
    await rename(partial, path.join(directory, name));
  },
  entries: async () => {
    const names = await readdir(directory).catch(() => []);
    const queued = await Promise.all(
      names
        .filter((name) => name.endsWith(".json") && !name.startsWith("."))
        .toSorted()
        .map(async (name) =>
          queuedOf(
            name,
            await readFile(path.join(directory, name), "utf-8").catch(() => "")
          )
        )
    );
    return queued.flat();
  },
  remove: async (entry) => {
    await rm(path.join(directory, entry.name), { force: true });
  },
});

// Answers that no retry changes: a malformed or too large prompt, a server that refuses the
// hook's host or origin, or one that fails on this prompt, which must not hold the queue back.
const REFUSED = new Set([400, 403, 413, 422, 500]);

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
      return REFUSED.has(response.status) ? "rejected" : "unreachable";
    } catch {
      return "unreachable";
    }
  };

const optionOf = (argv: readonly string[], name: string) => {
  const at = argv.indexOf(name);
  return at === -1 ? undefined : argv[at + 1];
};

// An agent's settings, empty when the file does not exist yet, or nothing when it exists and is
// not a JSON object, which the Learner, not Grifando, must fix.
const readSettings = async (
  file: string
): Promise<Record<string, unknown> | undefined> => {
  const content = await readFile(file, "utf-8").catch(() => "{}");
  try {
    const value: unknown = JSON.parse(content);
    return isRecord(value) ? value : undefined;
  } catch {
    return undefined;
  }
};

// An address Grifando's hook can post to: http or https, written in full.
const isHttpAddress = (url: string) => {
  try {
    const { protocol } = new URL(url);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
};

const queueDirectoryOf = (home: string) =>
  path.join(home, ".local", "state", "grifando", "queue");

// Installs or uninstalls the hook in the agent's settings, keeping the first backup.
const configure = async (
  action: "install" | "uninstall",
  agent: string | undefined,
  run: Run
): Promise<number> => {
  const relative = agent === undefined ? undefined : SETTINGS_FILES[agent];
  if (relative === undefined || agent === undefined) {
    run.stdout.write("Agents: claude-code, codex.\n");
    return 1;
  }
  const file = path.join(run.home, ...relative);
  const url = optionOf(run.argv, "--url");
  if (url !== undefined && !isHttpAddress(url)) {
    run.stdout.write(
      `--url takes an http or https address, such as ${DEFAULT_URL}.\n`
    );
    return 1;
  }
  const settings = await readSettings(file);
  if (settings === undefined) {
    run.stdout.write(
      `${file} is not a JSON object; fix it first. Nothing changed.\n`
    );
    return 1;
  }
  const command = `"${run.nodePath}" "${run.scriptPath}" ${agent}${url === undefined ? "" : ` --url ${url}`}`;
  const next =
    action === "install"
      ? withCaptureHook(settings, command)
      : withoutCaptureHook(settings);
  await mkdir(path.dirname(file), { recursive: true });
  // The first backup stays: a later install must not overwrite it with Grifando's own settings.
  await Promise.allSettled([copyFile(file, `${file}.before-grifando`, 1)]);
  // Written whole, then renamed over the file, so that the agent never reads half of it.
  const partial = `${file}.grifando-partial`;
  await writeFile(partial, `${JSON.stringify(next, null, 2)}\n`);
  await rename(partial, file);
  if (action === "uninstall") {
    // Prompts never delivered are the Learner's text: they leave with the hook.
    await rm(queueDirectoryOf(run.home), { force: true, recursive: true });
  }
  run.stdout.write(
    action === "install"
      ? `Grifando's hook is in ${file}. Restart the agent to load it.\n`
      : `Grifando's hook left ${file}.\n`
  );
  return 0;
};

interface Run {
  readonly argv: readonly string[];
  readonly home: string;
  readonly nodePath: string;
  readonly scriptPath: string;
  readonly stdin: Readable;
  readonly stdout: Writable;
}

/** Runs the command; its answer is the exit code, 0 whenever it runs as a hook. */
export const main = async (run: Run): Promise<number> => {
  const [first, second] = run.argv;
  if (first === "install" || first === "uninstall") {
    return configure(first, second, run);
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
