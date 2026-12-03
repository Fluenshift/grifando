import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BandList, ScoreLoop } from "./score";

describe("ScoreLoop", () => {
  it("writes the Overall Score and its band, read as one sentence", () => {
    render(<ScoreLoop band="Clear" score={71} />);

    expect(
      screen.getByText("Nota 71 de 100, faixa Claro").closest("p")?.textContent
    ).toBe("Nota 71 de 100, faixa Claro71Claro");
  });

  it("keeps the pen's number and band from screen readers, which read the sentence", () => {
    render(<ScoreLoop band="Clear" score={71} />);

    expect(screen.getByText("71")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("BandList", () => {
  it("lists the Proficiency Bands with their ranges, in Portuguese", () => {
    render(<BandList band="Clear" />);

    expect(
      within(screen.getByRole("list", { name: "Faixas da nota" }))
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toStrictEqual([
      "0–49 Precisa de revisão",
      "50–69 Compreensível",
      "70–84 Claro",
      "85–100 Natural",
    ]);
  });

  it("marks the Evaluation's band", () => {
    render(<BandList band="Clear" />);

    expect(
      screen
        .getAllByRole("listitem")
        .map((item) => item.getAttribute("aria-current"))
    ).toStrictEqual([null, null, "true", null]);
  });
});
