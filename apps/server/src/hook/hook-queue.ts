// The capture hook's queue on disk (docs/adr/0057, docs/adr/0059): one file per prompt that
// Grifando has not taken yet, readable by its owner only. The hook adds to it and drains it; the
// installer clears it when a hook leaves. Plain Node, so that the hook starts fast.
import { randomUUID } from "node:crypto";
import {
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";

import type { CaptureAgent } from "@grifando/contract";

import { isRecord } from "./capture-hook";
import type { HookQueue, QueuedSubmission } from "./capture-hook";

export const queueDirectoryOf = (home: string) =>
  path.join(home, ".local", "state", "grifando", "queue");

export const isAgent = (value: string | undefined): value is CaptureAgent =>
  value === "claude-code" || value === "codex" || value === "antigravity";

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
