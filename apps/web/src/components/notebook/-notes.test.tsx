import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FindingNote, SuggestionNote } from "./notes";

const renderNote = () => {
  render(
    <ol>
      <FindingNote
        finding={{
          category: "Verb form/tense",
          correction: "fixes",
          explanation: "This PR é singular, na terceira pessoa.",
          originalText: "fix",
          severity: "Moderate",
        }}
        id="desk-finding-0"
        number={1}
      />
    </ol>
  );
  return screen.getByRole("listitem");
};

describe("FindingNote", () => {
  it("carries the id the mark points at", () => {
    expect(renderNote()).toHaveAttribute("id", "desk-finding-0");
  });

  it("names the error by its number", () => {
    expect(within(renderNote()).getByText("Erro 1")).toBeInTheDocument();
  });

  it("strikes the original and writes the Correction in pen, both in English", () => {
    const note = renderNote();

    expect(
      [
        within(note).getByText("fix", { selector: "s" }),
        within(note).getByText("fixes"),
      ].map((part) => part.getAttribute("lang"))
    ).toStrictEqual(["en", "en"]);
  });

  it("explains it and tags its Error Category and Finding Severity in Portuguese", () => {
    const note = renderNote();

    expect(
      [
        "This PR é singular, na terceira pessoa.",
        "Forma/tempo verbal",
        "Moderada",
      ].map((text) => within(note).queryByText(text) !== null)
    ).toStrictEqual([true, true, true]);
  });
});

describe("SuggestionNote", () => {
  it("offers the alternative in pen and says it is not an error", () => {
    render(
      <ol>
        <SuggestionNote
          id="desk-suggestion-0"
          suggestion={{
            alternative: "edge cases with soft-deleted users",
            explanation: "Depende do que você quis dizer.",
            originalText: "edge cases with deleted users",
          }}
        />
      </ol>
    );
    const note = screen.getByRole("listitem");

    expect([
      note.id,
      within(note).getByText("edge cases with soft-deleted users").lang,
      within(note).queryByText("Sugestão, não é erro") !== null,
    ]).toStrictEqual(["desk-suggestion-0", "en", true]);
  });
});
