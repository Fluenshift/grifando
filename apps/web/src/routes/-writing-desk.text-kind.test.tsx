// The Writing Desk's Text Kind (TK-05, docs/specs/2026-11-23-text-kinds.md): the Learner circles
// what they pasted on the strip beside the text box (docs/adr/0054), the choice travels with the
// Writing Sample, and the desk starts from the last choice made in this browser, or from Outro.
// Practice writing offers no choice (TK-09).
import type { TextKind } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { createInMemoryAcademyClient } from "../features/academy/in-memory-academy-client";
import type { EvaluationClient } from "../features/evaluations/evaluation-client";
import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { TEXT_KIND_STORAGE_KEY } from "../features/evaluations/text-kinds";
import { createAppRouter } from "../router";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

// An in-memory client that also keeps every submission it receives.
const recordingClient = () => {
  const client = createInMemoryEvaluationClient();
  const submitted: (readonly [string, TextKind])[] = [];
  const evaluationClient: EvaluationClient = {
    ...client,
    evaluateWriting: (writingSample, textKind) => {
      submitted.push([writingSample, textKind]);
      return client.evaluateWriting(writingSample, textKind);
    },
  };
  return { evaluationClient, submitted };
};

const renderDesk = (evaluationClient = createInMemoryEvaluationClient()) =>
  render(
    <RouterProvider
      router={createAppRouter({
        evaluationClient,
        history: createMemoryHistory({ initialEntries: ["/"] }),
      })}
    />
  );

const textKindChoice = () =>
  screen.findByRole("group", { name: "Tipo de texto" });

const checkedKind = async () =>
  within(await textKindChoice())
    .getByRole("radio", { checked: true })
    .getAttribute("value");

const evaluate = async (
  user: ReturnType<typeof userEvent.setup>,
  writingSample: string
) => {
  await user.type(
    await screen.findByRole("textbox", { name: "Texto em inglês" }),
    writingSample
  );
  await user.click(screen.getByRole("button", { name: "Avaliar" }));
};

describe("the Writing Desk's Text Kind", () => {
  test("offers the four Text Kinds beside the text box, Outro when nothing was chosen before (TK-05)", async () => {
    renderDesk();
    const choice = await textKindChoice();

    expect(
      within(choice)
        .getAllByRole("radio")
        .map((radio) => radio.getAttribute("value"))
    ).toStrictEqual(["prompt", "issue", "pull-request", "other"]);
    expect(
      within(choice).getByRole("radio", { name: "Pull request" })
    ).toBeInTheDocument();
    expect(await checkedKind()).toBe("other");
  });

  test("marks the English names of the Text Kinds as English", async () => {
    renderDesk();
    const choice = await textKindChoice();

    expect(within(choice).getByText("Pull request")).toHaveAttribute(
      "lang",
      "en"
    );
    expect(within(choice).getByText("Outro")).not.toHaveAttribute("lang");
  });

  test("sends the chosen Text Kind with the Writing Sample (TK-05)", async () => {
    const user = userEvent.setup();
    const { evaluationClient, submitted } = recordingClient();
    renderDesk(evaluationClient);

    await user.click(
      within(await textKindChoice()).getByRole("radio", {
        name: "Pull request",
      })
    );
    await evaluate(user, "Fix the flaky test.");

    await waitFor(() => {
      expect(submitted).toHaveLength(1);
    });
    expect(submitted).toStrictEqual([["Fix the flaky test.", "pull-request"]]);
    expect(await evaluationClient.listEvaluations()).toMatchObject([
      { textKind: "pull-request" },
    ]);
  });

  test("starts from the last choice made in this browser after a reload (TK-05)", async () => {
    const user = userEvent.setup();
    const first = renderDesk();
    await user.click(
      within(await textKindChoice()).getByRole("radio", { name: "Issue" })
    );
    first.unmount();

    renderDesk();

    expect(await checkedKind()).toBe("issue");
  });

  test("starts from Outro when the stored choice is not a Text Kind", async () => {
    localStorage.setItem(TEXT_KIND_STORAGE_KEY, "issue-comment");

    renderDesk();

    expect(await checkedKind()).toBe("other");
  });

  test.each([
    {
      block: () => {
        vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
          throw new DOMException("The operation is insecure.", "SecurityError");
        });
      },
      name: "refuses access to storage",
    },
    {
      block: () => {
        vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
          throw new DOMException("The operation is insecure.", "SecurityError");
        });
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
          throw new DOMException(
            "The quota has been exceeded.",
            "QuotaExceededError"
          );
        });
      },
      name: "fails every read and write",
    },
  ])(
    "works when the browser $name: Outro first, and the choice still travels",
    async ({ block }) => {
      block();
      const user = userEvent.setup();
      const { evaluationClient, submitted } = recordingClient();
      renderDesk(evaluationClient);
      const startedAt = await checkedKind();

      await user.click(
        within(await textKindChoice()).getByRole("radio", { name: "Prompt" })
      );
      await evaluate(user, "Summarize the failing job.");

      expect(startedAt).toBe("other");
      await waitFor(() => {
        expect(submitted).toHaveLength(1);
      });
      expect(submitted).toStrictEqual([
        ["Summarize the failing job.", "prompt"],
      ]);
    }
  );
});

describe("practice writing", () => {
  test("offers no Text Kind (TK-09)", async () => {
    render(
      <RouterProvider
        router={createAppRouter({
          academyClient: createInMemoryAcademyClient(),
          evaluationClient: createInMemoryEvaluationClient(),
          history: createMemoryHistory({
            initialEntries: ["/write?promptId=backend-1"],
          }),
        })}
      />
    );

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Technical English",
      })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("group", { name: "Tipo de texto" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "Text Kind" })
    ).not.toBeInTheDocument();
  });
});
