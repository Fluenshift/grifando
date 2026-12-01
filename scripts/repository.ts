// What every gate script shares: the repository root, and the error a script reports as its
// failure (exit 1) rather than as a crash.

import path from "node:path";

export class ScriptError extends Error {
  override name = "ScriptError";
}

export const repoRoot = path.resolve(import.meta.dirname, "..");

// A tool's own JavaScript entry, which the running Node starts. Stub for #393.
export function toolEntry(
  root: string,
  packageName: string,
  command: string = packageName
): string {
  return path.join(root, packageName, command);
}
