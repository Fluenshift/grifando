import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BandList, ScoreLoop } from "./score";

describe("ScoreLoop", () => {
  it("writes the Overall Score and its band, read as one image", () => {
    render(<ScoreLoop band="Clear" score={71} />);

    expect(
      screen.getByRole("img", { name: "Nota 71 de 100, faixa Claro" })
    ).toBeInTheDocument();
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
