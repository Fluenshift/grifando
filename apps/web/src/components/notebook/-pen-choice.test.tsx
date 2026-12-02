import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PenChoice } from "./pen-choice";

const OPTIONS = [
  { label: "Prompt", value: "prompt" },
  { label: "Issue", value: "issue" },
] as const;

const renderChoice = () => {
  const onChange = vi.fn();
  render(
    <PenChoice
      label="Tipo de texto"
      name="text-kind"
      onChange={onChange}
      options={OPTIONS}
      value="prompt"
    />
  );
  return {
    group: screen.getByRole("group", { name: "Tipo de texto" }),
    onChange,
  };
};

describe("PenChoice", () => {
  it("offers each option as a radio, the chosen one checked", () => {
    const { group } = renderChoice();

    expect(
      within(group)
        .getAllByRole("radio")
        .map((radio) => [
          radio.getAttribute("value"),
          (radio as HTMLInputElement).checked,
        ])
    ).toStrictEqual([
      ["prompt", true],
      ["issue", false],
    ]);
  });

  it("reports the option the Learner picks", async () => {
    const { group, onChange } = renderChoice();

    await userEvent.click(within(group).getByRole("radio", { name: "Issue" }));

    expect(onChange).toHaveBeenLastCalledWith("issue");
  });
});
