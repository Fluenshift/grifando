// The Writing Desk's Text Kind (TK-05, docs/specs/2026-11-23-text-kinds.md): the Learner says what
// they pasted beside the text box, the choice travels with the Writing Sample, and the desk starts
// from the last choice made in this browser, or from Other. Practice writing offers no choice
// (TK-09).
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

const textKindControl = () =>
  screen.findByRole("combobox", { name: "Text Kind" });

const evaluate = async (
  user: ReturnType<typeof userEvent.setup>,
  writingSample: string
) => {
  await user.type(
    await screen.findByLabelText("Writing Sample"),
    writingSample
  );
  await user.click(screen.getByRole("button", { name: "Evaluate writing" }));
};

describe("the Writing Desk's Text Kind", () => {
  test("offers the four Text Kinds beside the text box, Other when nothing was chosen before (TK-05)", async () => {
    renderDesk();
    const control = await textKindControl();

    expect(
      within(control)
        .getAllByRole("option")
        .map((option) => option.textContent)
    ).toStrictEqual([
      "Prompt to an AI",
      "GitHub issue",
      "Pull request description",
      "Other",
    ]);
    expect(control).toHaveValue("other");
  });

  test("sends the chosen Text Kind with the Writing Sample (TK-05)", async () => {
    const user = userEvent.setup();
    const { evaluationClient, submitted } = recordingClient();
    renderDesk(evaluationClient);

    await user.selectOptions(
      await textKindControl(),
      "Pull request description"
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
    await user.selectOptions(await textKindControl(), "GitHub issue");
    first.unmount();

    renderDesk();

    expect(await textKindControl()).toHaveValue("issue");
  });

  test("starts from Other when the stored choice is not a Text Kind", async () => {
    localStorage.setItem(TEXT_KIND_STORAGE_KEY, "issue-comment");

    renderDesk();

    expect(await textKindControl()).toHaveValue("other");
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
    "works when the browser $name: Other first, and the choice still travels",
    async ({ block }) => {
      block();
      const user = userEvent.setup();
      const { evaluationClient, submitted } = recordingClient();
      renderDesk(evaluationClient);
      const control = await textKindControl();
      const startedAt = (control as HTMLSelectElement).value;

      await user.selectOptions(control, "Prompt to an AI");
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
          history: createMemoryHistory({ initialEntries: ["/write"] }),
        })}
      />
    );

    expect(
      await screen.findByRole("heading", { level: 1, name: "Write" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "Text Kind" })
    ).not.toBeInTheDocument();
  });
});
