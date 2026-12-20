import { describe, expect, it } from "vitest";

import { typedPromptText } from "./typed-prompt";

describe("typedPromptText", () => {
  it("keeps a typed prompt, trimmed", () => {
    expect(typedPromptText("  Please fix the failing test  ")).toBe(
      "Please fix the failing test"
    );
  });

  it.each([
    ["a slash command", "/clear"],
    ["a slash command with arguments", "/caveman full"],
    ["a slash command after spaces", "  /model opus"],
    ["a shell line", "! git status --short"],
    ["a memory line", "# always run pnpm test before pushing"],
    ["two words", "ok go"],
    ["a paste placeholder alone", "[Pasted text #2 +10 lines]"],
    ["an empty prompt", "   "],
  ])("keeps nothing of %s", (_name, text) => {
    expect(typedPromptText(text)).toBeUndefined();
  });

  // Claude Code runs the hook for the messages it inserts itself, too (#465).
  it.each([
    [
      "a task notification",
      "<task-notification>\n<task-id>b1</task-id>\n<status>completed</status>\n</task-notification>",
    ],
    [
      "a system reminder",
      "<system-reminder>\nThe user has not replied in a while.\n</system-reminder>",
    ],
    [
      "a slash command's record",
      "<command-name>/clear</command-name>\n<command-message>clear</command-message>",
    ],
    [
      "a local command's output",
      "  <local-command-stdout>Done, all tests pass</local-command-stdout>",
    ],
  ])("keeps nothing of %s the harness inserted", (_name, text) => {
    expect(typedPromptText(text)).toBeUndefined();
  });

  // A harness tag's name holds a hyphen, and no standard HTML element's does (#503).
  it.each([
    "<div> overflows its parent on mobile",
    "<p> tags get an extra margin here",
    "<button> stays disabled after the submit",
  ])("keeps a prompt that starts with an HTML tag: %s", (text) => {
    expect(typedPromptText(text)).toBe(text);
  });

  it("keeps a typed prompt that mentions a tag after its first word", () => {
    expect(
      typedPromptText("Why does <task-notification> show up in my prompts?")
    ).toBe("Why does <task-notification> show up in my prompts?");
  });

  it("keeps a prompt of exactly three words", () => {
    expect(typedPromptText("yes do it")).toBe("yes do it");
  });

  it("keeps the lines of a prompt typed on several lines", () => {
    expect(
      typedPromptText("First fix the parser.\nThen run the tests again.")
    ).toBe("First fix the parser.\nThen run the tests again.");
  });

  // An agent that sends a placeholder where text or an image was pasted keeps it out.
  it("leaves paste and image placeholders out", () => {
    expect(
      typedPromptText(
        "[Image #1] Look at this log [Pasted text #1 +42 lines] and fix the bug [Pasted text #2]"
      )
    ).toBe("Look at this log and fix the bug");
  });

  // Postgres refuses a NUL character in text.
  it("drops NUL characters", () => {
    expect(typedPromptText("Please fix\u0000 the failing test")).toBe(
      "Please fix the failing test"
    );
  });
});
