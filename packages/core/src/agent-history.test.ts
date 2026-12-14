import { describe, expect, it } from "vitest";

import { typedPromptOf } from "./agent-history";

const MOMENT = 1_765_720_000_000;

// One entry of Claude Code's ~/.claude/history.jsonl, as it writes them.
const claudeCode = (display: unknown, timestamp: unknown = MOMENT) =>
  JSON.stringify({
    display,
    pastedContents: {},
    project: "/home/learner/project",
    sessionId: "session-1",
    timestamp,
  });

// One entry of Antigravity CLI's ~/.gemini/antigravity-cli/history.jsonl, Claude Code's shape.
const antigravity = (display: unknown, timestamp: unknown = MOMENT) =>
  JSON.stringify({
    conversationId: "conversation-1",
    display,
    timestamp,
    workspace: "/home/learner/project",
  });

// One entry of Codex's ~/.codex/history.jsonl, its time in seconds.
const codex = (text: unknown, ts: unknown = MOMENT / 1000) =>
  JSON.stringify({ session_id: "session-1", text, ts });

describe("typedPromptOf", () => {
  it("reads the typed prompt and its time from a Claude Code entry", () => {
    expect(
      typedPromptOf("claude-code", claudeCode("Please fix the failing test"))
    ).toStrictEqual({
      text: "Please fix the failing test",
      writtenAt: new Date(MOMENT),
    });
  });

  it("reads the typed prompt and its time in seconds from a Codex entry", () => {
    expect(
      typedPromptOf("codex", codex("Explain why the build fails"))
    ).toStrictEqual({
      text: "Explain why the build fails",
      writtenAt: new Date(MOMENT),
    });
  });

  it("reads the typed prompt and its time from an Antigravity CLI entry", () => {
    expect(
      typedPromptOf(
        "antigravity",
        antigravity("Explain the failing deploy step")
      )
    ).toStrictEqual({
      text: "Explain the failing deploy step",
      writtenAt: new Date(MOMENT),
    });
  });

  it("captures nothing from an Antigravity CLI slash command", () => {
    expect(
      typedPromptOf("antigravity", antigravity("/model gemini"))
    ).toBeUndefined();
  });

  it.each([
    ["a slash command", "/clear"],
    ["a slash command with arguments", "/caveman full"],
    ["a slash command after spaces", "  /model opus"],
    ["a shell line", "! git status --short"],
    ["a memory line", "# always run pnpm test before pushing"],
    ["two words", "ok go"],
    ["a paste alone", "[Pasted text #2 +10 lines]"],
    ["an empty entry", "   "],
  ])("captures nothing from %s", (_name, display) => {
    expect(typedPromptOf("claude-code", claudeCode(display))).toBeUndefined();
  });

  it("captures nothing from a Codex slash command", () => {
    expect(typedPromptOf("codex", codex("/model gpt-5"))).toBeUndefined();
  });

  // Pasted text is often a log or an AI's answer, not the Learner's writing (docs/adr/0056).
  it("leaves pasted text and images out of what the Learner typed", () => {
    expect(
      typedPromptOf(
        "claude-code",
        claudeCode(
          "[Image #1] Look at this log [Pasted text #1 +42 lines] and fix the bug [Pasted text #2]"
        )
      )?.text
    ).toBe("Look at this log and fix the bug");
  });

  it("keeps the lines of a prompt typed on several lines", () => {
    expect(
      typedPromptOf(
        "claude-code",
        claudeCode("First fix the parser.\nThen run the tests again.")
      )?.text
    ).toBe("First fix the parser.\nThen run the tests again.");
  });

  it("keeps a prompt of exactly three words", () => {
    expect(typedPromptOf("claude-code", claudeCode("yes do it"))?.text).toBe(
      "yes do it"
    );
  });

  it.each([
    ["a line that is not JSON", "{not json"],
    ["an entry without text", JSON.stringify({ timestamp: MOMENT })],
    ["an entry whose text is not a string", claudeCode(42)],
    [
      "an entry without a time",
      claudeCode("Please fix the failing test", null),
    ],
  ])("skips %s", (_name, line) => {
    expect(typedPromptOf("claude-code", line)).toBeUndefined();
  });

  it("skips a Codex entry without a time", () => {
    expect(
      typedPromptOf("codex", codex("Explain why the build fails", "soon"))
    ).toBeUndefined();
  });
});
