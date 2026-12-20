// Installs and uninstalls the capture hook (docs/adr/0057) in an agent's settings, for the hook's
// own command (`grifando-hook.mjs install|uninstall`) and for the `grifando` command
// (docs/adr/0058). Plain Node, so that the hook starts fast.
import {
  copyFile,
  mkdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import type { Writable } from "node:stream";

import {
  holdsCaptureHook,
  isRecord,
  withCaptureHook,
  withoutCaptureHook,
} from "./capture-hook";
import { directoryQueue, queueDirectoryOf } from "./hook-queue";

export const DEFAULT_URL = "http://127.0.0.1:3001";

// The agents a hook runs in, and where each keeps the hooks it runs.
const SETTINGS_FILES: Readonly<Record<string, readonly string[]>> = {
  "claude-code": [".claude", "settings.json"],
  codex: [".codex", "hooks.json"],
};

export const optionOf = (argv: readonly string[], name: string) => {
  const at = argv.indexOf(name);
  return at === -1 ? undefined : argv[at + 1];
};

const jsonObjectOf = (content: string): Record<string, unknown> | undefined => {
  try {
    const value: unknown = JSON.parse(content);
    return isRecord(value) ? value : undefined;
  } catch {
    return undefined;
  }
};

// Why Node could not read a file, by its code, such as `EISDIR` or `EACCES`.
const reasonOf = (error: unknown) =>
  isRecord(error) && typeof error.code === "string"
    ? error.code
    : String(error);

// An agent's settings, empty when the file does not exist yet, or why Grifando leaves the file as
// it is: one it cannot read, with the error (#503, #506), or one that is not a JSON object. The
// Learner, not Grifando, must fix either.
const readSettings = async (
  file: string
): Promise<Record<string, unknown> | string> => {
  try {
    return (
      jsonObjectOf(await readFile(file, "utf-8")) ??
      `${file} is not a JSON object; fix it first. Nothing changed.\n`
    );
  } catch (error) {
    return isRecord(error) && error.code === "ENOENT"
      ? {}
      : `${file} cannot be read (${reasonOf(error)}); fix it first. Nothing changed.\n`;
  }
};

// Prompts never delivered are the Learner's text: an agent's leave with its hook. The queue goes
// whole, with any file no hook can read, once no other agent's prompt is left in it (#503).
const forgetQueuedPrompts = async (directory: string, agent: string) => {
  const queue = directoryQueue(directory);
  const entries = await queue.entries();
  if (entries.every(({ submission }) => submission.agent === agent)) {
    await rm(directory, { force: true, recursive: true });
    return;
  }
  await Promise.all(
    entries
      .filter(({ submission }) => submission.agent === agent)
      .map((entry) => queue.remove(entry))
  );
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

/** What installing the hook needs: the options, the home, and the hook command's own file. */
export interface InstallRun {
  readonly argv: readonly string[];
  readonly home: string;
  readonly nodePath: string;
  /** The hook's file, `dist/grifando-hook.mjs`, which the agent's settings name. */
  readonly scriptPath: string;
  readonly stdout: Writable;
}

// Installs or uninstalls the hook in the agent's settings, keeping the first backup.
export const configureHook = async (
  action: "install" | "uninstall",
  agent: string | undefined,
  run: InstallRun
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
  if (typeof settings === "string") {
    run.stdout.write(settings);
    return 1;
  }
  const command = `"${run.nodePath}" "${run.scriptPath}" ${agent}${url === undefined ? "" : ` --url ${url}`}`;
  const next =
    action === "install"
      ? withCaptureHook(settings, command)
      : withoutCaptureHook(settings);
  await mkdir(path.dirname(file), { recursive: true });
  // A backup holds the Learner's settings from before Grifando, so only an install makes one, of
  // settings without Grifando's hook, and the first one stays (#503, #506).
  if (action === "install" && !holdsCaptureHook(settings)) {
    await Promise.allSettled([copyFile(file, `${file}.before-grifando`, 1)]);
  }
  // Written whole, then renamed over the file, so that the agent never reads half of it.
  const partial = `${file}.grifando-partial`;
  await writeFile(partial, `${JSON.stringify(next, null, 2)}\n`);
  await rename(partial, file);
  if (action === "uninstall") {
    await forgetQueuedPrompts(queueDirectoryOf(run.home), agent);
  }
  run.stdout.write(
    action === "install"
      ? `Grifando's hook is in ${file}. Restart the agent to load it.\n`
      : `Grifando's hook left ${file}.\n`
  );
  return 0;
};
