import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { LINT_ARGS, pnpmCommand } from "./gate-selftest.ts";
import { repoRoot, toolEntry } from "./repository.ts";

const version = (cwd: string, entry: string) =>
  spawnSync(process.execPath, [entry, "--version"], { cwd, encoding: "utf8" });

const selftestSource = () =>
  readFileSync(path.join(repoRoot, "scripts", "gate-selftest.ts"), "utf8");

describe("the gate self-tests start on Windows too (#393)", () => {
  it("start tsc from TypeScript's own entry with the running Node", () => {
    const result = version(repoRoot, toolEntry(repoRoot, "typescript", "tsc"));
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /\d+\.\d+\.\d+/);
  });

  it("start Vitest from the workspace's own entry with the running Node", () => {
    const workspace = path.join(repoRoot, "packages", "core");
    const result = version(workspace, toolEntry(workspace, "vitest"));
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /\d+\.\d+\.\d+/);
  });

  it("lint the whole tree with the root lint script's arguments", () => {
    const manifest: unknown = JSON.parse(
      readFileSync(path.join(repoRoot, "package.json"), "utf8")
    );
    assert.ok(typeof manifest === "object" && manifest !== null);
    const scripts = "scripts" in manifest ? manifest.scripts : undefined;
    assert.ok(typeof scripts === "object" && scripts !== null);
    const lint = "lint" in scripts ? scripts.lint : undefined;
    assert.equal(lint, ["oxlint", ...LINT_ARGS].join(" "));
  });

  it("start pnpm by name and without a shell outside Windows", () => {
    assert.deepEqual(pnpmCommand("linux", ["install", "--frozen-lockfile"]), {
      command: "pnpm",
      args: ["install", "--frozen-lockfile"],
      shell: false,
    });
  });

  it("start pnpm through the shell on Windows, where it may be a .cmd shim", () => {
    assert.deepEqual(pnpmCommand("win32", ["install", "--frozen-lockfile"]), {
      command: "pnpm install --frozen-lockfile",
      args: [],
      shell: true,
    });
  });

  it("start no tool through pnpm's shims, and neither Node nor pnpm by name", () => {
    const source = selftestSource();
    assert.doesNotMatch(source, /\.bin\b/);
    assert.doesNotMatch(source, /"node"/);
    assert.doesNotMatch(source, /run\([^)]*"pnpm"/);
  });
});
