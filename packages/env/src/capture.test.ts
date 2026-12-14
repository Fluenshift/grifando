import { homedir } from "node:os";
import path from "node:path";

import { ConfigProvider, Effect, Layer, Option } from "effect";
import { describe, expect, it } from "vitest";

import { CaptureConfig } from "./capture";

const captureWith = (env: Record<string, string>) =>
  Effect.runSync(
    Effect.provide(
      CaptureConfig,
      CaptureConfig.layer.pipe(
        Layer.provide(ConfigProvider.layer(ConfigProvider.fromEnvRecord(env)))
      )
    )
  );

describe("CaptureConfig", () => {
  it("reads each agent's history from its variable", () => {
    expect(
      captureWith({
        ANTIGRAVITY_HISTORY:
          "/home/learner/.gemini/antigravity-cli/history.jsonl",
        CLAUDE_CODE_HISTORY: "/home/learner/.claude/history.jsonl",
        CODEX_HISTORY: "/home/learner/.codex/history.jsonl",
      })
    ).toStrictEqual({
      antigravityHistory: Option.some(
        "/home/learner/.gemini/antigravity-cli/history.jsonl"
      ),
      claudeCodeHistory: Option.some("/home/learner/.claude/history.jsonl"),
      codexHistory: Option.some("/home/learner/.codex/history.jsonl"),
    });
  });

  // As a shell would: the hint on Coletados writes the paths this way (#456).
  it("expands a leading ~/ to the home directory", () => {
    expect(
      captureWith({ CLAUDE_CODE_HISTORY: "~/.claude/history.jsonl" })
        .claudeCodeHistory
    ).toStrictEqual(Option.some(path.join(homedir(), ".claude/history.jsonl")));
  });

  it("leaves an agent off when its variable is unset or empty", () => {
    expect(
      captureWith({
        CLAUDE_CODE_HISTORY: "/home/learner/.claude/history.jsonl",
        CODEX_HISTORY: "",
      })
    ).toStrictEqual({
      antigravityHistory: Option.none(),
      claudeCodeHistory: Option.some("/home/learner/.claude/history.jsonl"),
      codexHistory: Option.none(),
    });
  });
});
