// What every gate script shares: the repository root, and the error a script reports as its
// failure (exit 1) rather than as a crash.

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

export class ScriptError extends Error {
  override name = "ScriptError";
}

export const repoRoot = path.resolve(import.meta.dirname, "..");

// A tool's own JavaScript entry: the file pnpm's shim hands to Node. The shim is a shell script
// on Linux and a .cmd file on Windows, and Node starts neither on Windows, so the gate scripts
// start the entry with the running Node instead (#390, #393). `command` names the entry when it
// differs from the package's name, as `tsc` does in `typescript`.
export function toolEntry(
  root: string,
  packageName: string,
  command: string = packageName
): string {
  const manifestFile = createRequire(path.join(root, "package.json")).resolve(
    `${packageName}/package.json`
  );
  const manifest: unknown = JSON.parse(readFileSync(manifestFile, "utf8"));
  const bin = isRecord(manifest) ? manifest["bin"] : undefined;
  const entry = isRecord(bin) ? bin[command] : bin;
  if (typeof entry !== "string")
    throw new ScriptError(`${manifestFile}: no bin entry for ${command}`);
  return path.join(path.dirname(manifestFile), entry);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
