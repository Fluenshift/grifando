// The Writing Desk in Caderno grifado (docs/adr/0054, #400): Novo texto on a strip of paper above
// the open notebook, and the last evaluated text in the notebook below, its marks on the left page
// and its corrections on the right. The interface speaks Portuguese (docs/adr/0048).
import type { EvaluationSubmissionResult } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { EvaluationRequestError } from "../features/evaluations/evaluation-client";
import type { EvaluationClient } from "../features/evaluations/evaluation-client";
import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";

const writingSample = "Explain why the tset fails and how I can fix it.";
const correctedText = "Explain why the test fails and how I can fix it.";

const scenario = {
  correctedText: { kind: "literal", value: correctedText },
  detail: {
    band: "Clear",
    evaluatedAt: "2026-09-01T12:00:00.000Z",
    evaluatedEnglishWordCount: 11,
    findings: [
      {
        category: "Spelling",
        correction: "test",
        explanation: "As letras estão trocadas.",
        originalText: "tset",
        severity: "Minor",
      },
    ],
    model: "openai/gpt-5.6-terra",
    provider: "OpenRouter",
    rubricVersion: "2-provisional",
    score: 82,
    suggestions: [
      {
        alternative: "how to fix it",
        explanation: "A forma curta é um pouco mais direta.",
        originalText: "how I can fix it",
      },
    ],
    summary: "Um erro de ortografia; o sentido continua claro.",
  },
  kind: "created",
} as const;

const READY = "Avaliação pronta: nota 82, faixa Claro, 1 erro e 1 sugestão.";

const renderDesk = (
  evaluationClient: EvaluationClient = createInMemoryEvaluationClient({
    attempts: [scenario],
  }),
  initialEntry = "/"
) => {
  const router = createAppRouter({
    evaluationClient,
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  });
  render(<RouterProvider router={router} />);
  return router;
};

const strip = () => screen.findByRole("textbox", { name: "Texto em inglês" });

const leftPage = () => screen.getByRole("region", { name: "Seu texto" });

const rightPage = () => screen.getByRole("region", { name: "Correções" });

const notesList = () =>
  within(rightPage()).getByRole("list", { name: "Erros e sugestões" });

const evaluate = async (
  user: ReturnType<typeof userEvent.setup>,
  text = writingSample
) => {
  await user.type(await strip(), text);
  await user.click(screen.getByRole("button", { name: "Avaliar" }));
};

const waitUntilReady = (announcement = READY) =>
  waitFor(() => {
    expect(screen.getByRole("status")).toHaveTextContent(announcement);
  });

// The first two items of a list the test knows holds two.
const twoOf = <Item,>(items: readonly Item[]): readonly [Item, Item] => {
  const [first, second] = items;
  if (first === undefined || second === undefined) {
    throw new Error("The list holds fewer than two items");
  }
  return [first, second];
};

// The marks of the left page, in the order of the text: each points at its note.
const marksOfLeftPage = () =>
  twoOf([
    ...within(leftPage())
      .getByTestId("marked-text")
      .querySelectorAll<HTMLElement>("[aria-describedby]"),
  ]);

describe("the Writing Desk", () => {
  test("opens on Novo texto, above a notebook whose pages say what they will hold", async () => {
    renderDesk();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Novo texto" })
    ).toBeInTheDocument();
    const input = await strip();
    expect(input).toHaveValue("");
    expect(input).toHaveAttribute(
      "placeholder",
      "Cole aqui um texto em inglês…"
    );
    expect(input).toHaveAttribute("lang", "en");
    expect(input).toHaveAttribute("spellcheck", "true");
    expect(input).toHaveAccessibleDescription(
      "Enquanto você digita, o texto fica aqui. Avaliar envia o texto para Deterministic test adapter; a avaliação fica salva em Session memory."
    );
    expect(screen.getByRole("button", { name: "Avaliar" })).toBeDisabled();
    expect(screen.getByText("Ctrl/⌘ + Enter")).toBeInTheDocument();
    expect(leftPage()).toHaveTextContent(
      "Depois de avaliar, seu texto aparece aqui, com cada erro grifado e a correção escrita acima."
    );
    expect(rightPage()).toHaveTextContent(
      "A nota, uma anotação para cada erro e sugestão e a versão corrigida aparecem aqui."
    );
  });

  test("is the root even when an old prototype query remains", async () => {
    renderDesk(createInMemoryEvaluationClient(), "/?variant=ultra-compact");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Novo texto" })
    ).toBeInTheDocument();
    expect(screen.queryByText(/Interface prototype/u)).not.toBeInTheDocument();
    expect(screen.queryByText(/Ultra compact/u)).not.toBeInTheDocument();
  });

  test("shows the evaluated text, marked, on the left page", async () => {
    const user = userEvent.setup();
    const router = renderDesk();

    await evaluate(user);
    await waitUntilReady();

    const left = leftPage();
    expect(router.state.location.pathname).toBe("/");
    expect(left).toHaveFocus();
    expect(within(left).getByText("Outro")).toBeInTheDocument();
    expect(left.querySelector("time")).toHaveAttribute(
      "datetime",
      "2026-09-01T12:00:00.000Z"
    );
    expect(
      within(left).getByText(
        "11 palavras em inglês · 9,1 erros por 100 palavras · Rubrica 2 (provisória)"
      )
    ).toBeInTheDocument();
    expect(within(left).getByTestId("marked-text")).toHaveTextContent(
      /^Explain why the tset/u
    );
    expect(
      within(left).getByRole("button", { name: "Revisar este texto" })
    ).toBeInTheDocument();
  });

  test("dates an Evaluation made today as hoje, as H's notebook does", async () => {
    const user = userEvent.setup();
    renderDesk(
      createInMemoryEvaluationClient({
        attempts: [
          {
            ...scenario,
            detail: {
              ...scenario.detail,
              evaluatedAt: new Date().toISOString(),
            },
          },
        ],
      })
    );

    await evaluate(user);
    await waitUntilReady();

    expect(leftPage().querySelector("time")).toHaveTextContent(
      /^hoje, \d{2}:\d{2}$/u
    );
  });

  test("writes the corrections on the right page: the counts, the Score, the notes and the corrected version", async () => {
    const user = userEvent.setup();
    renderDesk();

    await evaluate(user);
    await waitUntilReady();

    const right = rightPage();
    expect(within(right).getByText("1 erro · 1 sugestão")).toBeInTheDocument();
    expect(
      within(right).getByText("Nota 82 de 100, faixa Claro")
    ).toBeInTheDocument();
    expect(
      within(within(right).getByRole("list", { name: "Faixas da nota" }))
        .getAllByRole("listitem")
        .filter((band) => band.getAttribute("aria-current") === "true")
        .map((band) => band.textContent)
    ).toStrictEqual(["70–84 Claro"]);
    expect(
      within(right).getByText(
        "Um erro de ortografia; o sentido continua claro."
      )
    ).toBeInTheDocument();
    const [finding, suggestion] = twoOf(
      within(notesList()).getAllByRole("listitem")
    );
    expect(finding).toHaveTextContent("Erro 1");
    expect(finding).toHaveTextContent("As letras estão trocadas.");
    expect(within(finding).getByText("Ortografia")).toBeInTheDocument();
    expect(within(finding).getByText("Leve")).toBeInTheDocument();
    expect(suggestion).toHaveTextContent("how to fix it");
    expect(
      within(suggestion).getByText("Sugestão, não é erro")
    ).toBeInTheDocument();
    expect(
      within(right).getByRole("heading", { name: "Versão corrigida" })
    ).toBeInTheDocument();
    expect(within(right).getByText(correctedText)).toHaveAttribute(
      "lang",
      "en"
    );
    expect(
      within(right).getByRole("link", { name: "Abrir avaliação" })
    ).toHaveAttribute("href", "/evaluations/evaluation-001");
  });

  test("says so when the Judge found no Error and no Suggestion", async () => {
    const user = userEvent.setup();
    renderDesk(
      createInMemoryEvaluationClient({
        attempts: [
          {
            correctedText: { kind: "submitted-writing" },
            detail: {
              ...scenario.detail,
              band: "Natural",
              findings: [],
              score: 96,
              suggestions: [],
            },
            kind: "created",
          },
        ],
      })
    );

    await evaluate(user, "This writing needs no correction.");
    await waitUntilReady(
      "Avaliação pronta: nota 96, faixa Natural, 0 erros e 0 sugestões."
    );

    expect(
      within(rightPage()).getByText("0 erros · 0 sugestões")
    ).toBeInTheDocument();
    expect(
      within(rightPage()).getByText("Nenhum erro neste texto.")
    ).toBeInTheDocument();
  });

  test("writes the counts as Progress does: a rate below 0,1 as <0,1, in the singular below 2", async () => {
    const user = userEvent.setup();
    renderDesk(
      createInMemoryEvaluationClient({
        attempts: [
          {
            ...scenario,
            detail: { ...scenario.detail, evaluatedEnglishWordCount: 2000 },
          },
        ],
      })
    );

    await evaluate(user);
    await waitUntilReady();

    expect(
      within(leftPage()).getByText(
        "2.000 palavras em inglês · <0,1 erro por 100 palavras · Rubrica 2 (provisória)"
      )
    ).toBeInTheDocument();
  });

  test("empties the strip for the next text, and Revisar este texto brings the evaluated one back with its Text Kind", async () => {
    const user = userEvent.setup();
    renderDesk();

    await user.click(await screen.findByRole("radio", { name: "Prompt" }));
    await evaluate(user);
    await waitUntilReady();

    const input = await strip();
    expect(input).toHaveValue("");
    expect(input).toHaveAttribute(
      "placeholder",
      "Cole aqui o próximo texto em inglês…"
    );
    expect(within(leftPage()).getByText("Prompt")).toHaveAttribute(
      "lang",
      "en"
    );

    await user.click(screen.getByRole("radio", { name: "Issue" }));
    await user.click(
      within(leftPage()).getByRole("button", { name: "Revisar este texto" })
    );

    expect(input).toHaveValue(writingSample);
    expect(input).toHaveFocus();
    expect(screen.getByRole("radio", { name: "Prompt" })).toBeChecked();
  });

  test("lights a note while its mark is hovered or focused, and a mark while its note is hovered", async () => {
    const user = userEvent.setup();
    renderDesk();

    await evaluate(user);
    await waitUntilReady();

    const [findingMark, suggestionMark] = marksOfLeftPage();
    const [findingNote, suggestionNote] = twoOf(
      within(notesList()).getAllByRole("listitem")
    );
    expect(findingMark).toHaveAccessibleDescription(
      /As letras estão trocadas\./u
    );
    expect(suggestionMark).toHaveAccessibleDescription(
      /A forma curta é um pouco mais direta\./u
    );

    await user.hover(findingMark);
    expect(findingNote).toHaveAttribute("data-active", "true");
    await user.unhover(findingMark);
    expect(findingNote).not.toHaveAttribute("data-active");

    await user.hover(suggestionNote);
    expect(suggestionMark).toHaveAttribute("data-active", "true");
    await user.unhover(suggestionNote);
    expect(suggestionMark).not.toHaveAttribute("data-active");

    await user.tab();
    expect(findingMark).toHaveFocus();
    expect(findingNote).toHaveAttribute("data-active", "true");
  });

  test("leaving a note puts out only its own light", async () => {
    const user = userEvent.setup();
    renderDesk();

    await evaluate(user);
    await waitUntilReady();

    const [findingMark] = marksOfLeftPage();
    const [findingNote, suggestionNote] = twoOf(
      within(notesList()).getAllByRole("listitem")
    );
    await user.hover(suggestionNote);
    await user.tab();
    expect(findingMark).toHaveFocus();
    await user.unhover(suggestionNote);

    expect(findingNote).toHaveAttribute("data-active", "true");
  });

  test("copies the corrected version", async () => {
    const user = userEvent.setup();
    renderDesk();

    await evaluate(user);
    await waitUntilReady();
    await user.click(
      within(rightPage()).getByRole("button", { name: "Copiar" })
    );

    expect(await navigator.clipboard.readText()).toBe(correctedText);
    expect(
      within(rightPage()).getByRole("button", { name: "Copiado" })
    ).toBeInTheDocument();
  });

  test("stacks in reading order: the strip, the left page, then the right page with its Errors before the corrected version", async () => {
    const user = userEvent.setup();
    renderDesk();

    await evaluate(user);
    await waitUntilReady();

    const input = await strip();
    const left = leftPage();
    const right = rightPage();
    const corrected = within(right).getByRole("heading", {
      name: "Versão corrigida",
    });
    expect(input.compareDocumentPosition(left)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    expect(left.compareDocumentPosition(right)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    expect(notesList().compareDocumentPosition(corrected)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
  });

  test("keeps long unbroken explanations inside the page", async () => {
    const user = userEvent.setup();
    renderDesk(
      createInMemoryEvaluationClient({
        attempts: [
          {
            ...scenario,
            detail: {
              ...scenario.detail,
              findings: [
                {
                  ...scenario.detail.findings[0],
                  explanation: "erro".repeat(120),
                },
              ],
            },
          },
        ],
      })
    );

    await evaluate(user);
    await waitUntilReady();

    expect(notesList()).toHaveClass("wrap-anywhere");
  });

  test("keeps the exact text read-only while it is evaluated, and sends it once", async () => {
    const pending = Promise.withResolvers<EvaluationSubmissionResult>();
    const evaluateWriting = vi.fn(() => pending.promise);
    const user = userEvent.setup();
    renderDesk({ ...createInMemoryEvaluationClient(), evaluateWriting });
    const exactWriting = "  Explain this failure.\nKeep spacing.  ";

    const input = await strip();
    await user.type(input, exactWriting);
    await user.click(screen.getByRole("button", { name: "Avaliar" }));

    expect(input).toHaveValue(exactWriting);
    expect(input).toHaveAttribute("readonly");
    expect(screen.getByRole("button", { name: "Avaliando…" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Avaliando…");
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        ctrlKey: true,
        key: "Enter",
      })
    );
    expect(evaluateWriting).toHaveBeenCalledTimes(1);

    pending.resolve({
      evaluation: {
        ...scenario.detail,
        correctedText,
        id: "evaluation-001",
        originalText: exactWriting,
        textKind: "other",
      },
      kind: "created",
    });
    await waitUntilReady();
    expect(input).toHaveValue("");
    expect(input).not.toHaveAttribute("readonly");
  });

  test("a second submission in the same moment sends nothing", async () => {
    const client = createInMemoryEvaluationClient({ attempts: [scenario] });
    const submitted: string[] = [];
    renderDesk({
      ...client,
      evaluateWriting: (sample, textKind) => {
        submitted.push(sample);
        return client.evaluateWriting(sample, textKind);
      },
    });

    const input = await strip();
    fireEvent.change(input, { target: { value: writingSample } });
    const form = input.closest("form");
    if (form === null) {
      throw new Error("The text box has no form");
    }
    // Both submissions reach the form before React renders the pending state.
    act(() => {
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true })
      );
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true })
      );
    });

    await waitUntilReady();
    expect(submitted).toStrictEqual([writingSample]);
  });

  test("evaluates with Ctrl + Enter, and each next text only when asked", async () => {
    const client = createInMemoryEvaluationClient({
      attempts: [scenario, scenario],
    });
    const evaluateWriting = vi.fn(client.evaluateWriting);
    const user = userEvent.setup();
    renderDesk({ ...client, evaluateWriting });

    await user.type(await strip(), writingSample);
    await user.keyboard("{Control>}{Enter}{/Control}");
    await waitUntilReady();
    expect(evaluateWriting).toHaveBeenCalledTimes(1);

    await user.type(await strip(), "A second text.");
    expect(evaluateWriting).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Avaliar" }));
    await waitFor(() => {
      expect(evaluateWriting).toHaveBeenCalledTimes(2);
    });
  });

  test("a later failure keeps the new text in the strip and the last Evaluation in the notebook", async () => {
    const user = userEvent.setup();
    renderDesk(
      createInMemoryEvaluationClient({
        attempts: [
          scenario,
          {
            error: new EvaluationRequestError(
              new Response(null, { status: 504 }),
              { code: "provider-timeout", retryable: true }
            ),
            kind: "failure",
          },
        ],
      })
    );

    await evaluate(user);
    await waitUntilReady();
    await evaluate(user, "A second text.");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "O provedor demorou demais. Espere um pouco e tente de novo."
    );
    expect(await strip()).toHaveValue("A second text.");
    expect(notesList()).toHaveTextContent("As letras estão trocadas.");
    expect(
      screen.getByRole("button", { name: "Tentar de novo" })
    ).toBeEnabled();
  });

  test("leaves Progress to count the new Evaluation", async () => {
    const user = userEvent.setup();
    renderDesk(
      createInMemoryEvaluationClient({
        attempts: [scenario],
        // Progress counts the current Rubric Version, the fixture's.
        currentRubricVersion: scenario.detail.rubricVersion,
        // The fixture is dated 2026-09-01; Progress counts the last 30 days.
        now: () => new Date("2026-09-15T12:00:00.000Z"),
      })
    );

    await evaluate(user);
    await waitUntilReady();
    await user.click(screen.getByRole("link", { name: "Progresso" }));

    expect(
      await screen.findByRole("region", { name: "Resumo do período" })
    ).toHaveTextContent("1 avaliação");
  });
});
