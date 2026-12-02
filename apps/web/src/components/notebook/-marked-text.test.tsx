import type {
  EvaluationFinding,
  EvaluationSuggestion,
} from "@grifando/contract";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { MarkedText } from "./marked-text";

const TEXT = "This PR fix the cache, so the profile depend of the bus.";

const FINDINGS: readonly EvaluationFinding[] = [
  {
    category: "Verb form/tense",
    correction: "fixes",
    explanation: "This PR é singular.",
    originalText: "fix",
    severity: "Moderate",
  },
  {
    category: "Preposition",
    correction: "depends on",
    explanation: "Depend pede on.",
    originalText: "depend of",
    severity: "Moderate",
  },
];

const SUGGESTIONS: readonly EvaluationSuggestion[] = [
  {
    alternative: "the profile service",
    explanation: "Depende do que você quis dizer.",
    originalText: "the profile",
  },
];

const renderText = (activeMarkId: string | null = null) => {
  const onActiveMarkChange = vi.fn();
  render(
    <MarkedText
      activeMarkId={activeMarkId}
      findings={FINDINGS}
      idPrefix="desk"
      onActiveMarkChange={onActiveMarkChange}
      suggestions={SUGGESTIONS}
      text={TEXT}
    />
  );
  return { onActiveMarkChange, text: screen.getByTestId("marked-text") };
};

const marksOf = (text: HTMLElement) => [...text.querySelectorAll("mark")];

describe("MarkedText", () => {
  it("keeps the Learner's English, marked as English", () => {
    const { text } = renderText();

    expect(text).toHaveAttribute("lang", "en");
  });

  it("highlights each Finding, numbered, and points at its note", () => {
    const { text } = renderText();

    expect(
      marksOf(text).map((mark) => [
        mark.firstChild?.textContent,
        mark.querySelector("sup")?.textContent,
        mark.getAttribute("aria-describedby"),
      ])
    ).toStrictEqual([
      ["fix", "1", "desk-finding-0"],
      ["depend of", "2", "desk-finding-1"],
    ]);
  });

  it("writes each Correction in pen above its error, out of the screen reader's way", () => {
    const { text } = renderText();
    const [first] = marksOf(text);
    if (!first) {
      throw new Error("No mark");
    }

    expect(within(first).getByText("fixes")).toHaveAttribute(
      "aria-hidden",
      "true"
    );
  });

  it("underlines a Suggestion and points at its note", () => {
    const { text } = renderText();

    expect(within(text).getByText("the profile")).toHaveAttribute(
      "aria-describedby",
      "desk-suggestion-0"
    );
  });

  it("reports the mark a Learner focuses, so its note can light up", async () => {
    const { onActiveMarkChange } = renderText();

    await userEvent.tab();

    expect(onActiveMarkChange).toHaveBeenLastCalledWith("finding-0");
  });

  it("lights the active mark", () => {
    const { text } = renderText("finding-1");

    expect(
      marksOf(text).map((mark) => mark.dataset["active"] ?? "false")
    ).toStrictEqual(["false", "true"]);
  });
});
