// The Exercise (`/exercises`) in Caderno grifado (docs/adr/0054, #405): the worksheet on the left
// page, one Exercise of the round at a time, and the notes on the right page, the Mistake Pattern
// it practices and the round. After an Attempt a wrong answer is struck through with the right one
// in pen above it, and the feedback holds the verdict, the right sentence and the explanation. The
// interface speaks Portuguese (docs/adr/0048); the Exercise itself stays in English. These screen
// tests assert roles, labels and the Portuguese copy (docs/adr/0049).
import type {
  DeployProfile,
  ExercisePattern,
  GradedAttempt,
  PendingExercise,
} from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { AcademyRequestError } from "../features/academy/academy-client";
import { createInMemoryAcademyClient } from "../features/academy/in-memory-academy-client";
import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { MissingAIKeyError } from "../features/settings/ai-key-store";
import { createAppRouter } from "../router";

// A moment the given number of days before now, in the browser's days.
const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
};

const dependOn: ExercisePattern = {
  category: "PREPOSITIONS",
  exampleCorrection: "depend on",
  exampleOriginal: "depend of",
  l1Transfer: true,
  occurrenceCount: 6,
  occurrences: [
    {
      correction: "depended on",
      evaluatedAt: daysAgo(0),
      original: "depended of",
      textKind: "pull-request",
    },
    {
      correction: "depends on",
      evaluatedAt: daysAgo(4),
      original: "depends of",
      textKind: "prompt",
    },
    {
      correction: "depending on",
      evaluatedAt: daysAgo(9),
      original: "depending of",
      textKind: "issue",
    },
  ],
  sentence: {
    after: " the event bus.",
    before: "Before, the profile service ",
    span: "depended of",
  },
};

const BLANK_INSTRUCTION = "Complete the sentence with the missing word.";
const BLANK_TEMPLATE =
  "The release depends ______ the database migration finishing first.";

const fillBlank: PendingExercise = {
  id: "blank",
  pattern: dependOn,
  prompt: {
    instruction: BLANK_INSTRUCTION,
    template: BLANK_TEMPLATE,
    type: "FILL_BLANK",
  },
  type: "FILL_BLANK",
};

const gradedBlank: GradedAttempt = {
  attemptId: "attempt-blank",
  exercise: {
    acceptableAnswers: ["on"],
    explanation: "'Depend' takes 'on': depend on something.",
    instruction: BLANK_INSTRUCTION,
    template: BLANK_TEMPLATE,
    type: "FILL_BLANK",
  },
  explanation: "'Depend' takes 'on': depend on something.",
  isCorrect: false,
};

const CHOICE_INSTRUCTION = "Choose the correct sentence.";
const CHOICE_OPTIONS = [
  "I depend of this library.",
  "I depend on this library.",
];

const multipleChoice: PendingExercise = {
  id: "choice",
  pattern: {
    category: "PREPOSITIONS",
    exampleCorrection: "I depend on this library.",
    exampleOriginal: "I depend of this library.",
    l1Transfer: false,
    occurrenceCount: 1,
    occurrences: [],
    sentence: null,
  },
  prompt: {
    instruction: CHOICE_INSTRUCTION,
    options: CHOICE_OPTIONS,
    type: "MULTIPLE_CHOICE",
  },
  type: "MULTIPLE_CHOICE",
};

const gradedChoice = (isCorrect: boolean): GradedAttempt => ({
  attemptId: "attempt-choice",
  exercise: {
    correctOptionIndex: 1,
    explanation: "Use 'depend on', not 'depend of'.",
    instruction: CHOICE_INSTRUCTION,
    options: CHOICE_OPTIONS,
    type: "MULTIPLE_CHOICE",
  },
  explanation: "Use 'depend on', not 'depend of'.",
  isCorrect,
});

const REWRITE_INSTRUCTION = "Rewrite the sentence correctly.";

// Its Mistake Pattern is gone: the notes leave the pattern out.
const rewrite: PendingExercise = {
  id: "rewrite",
  pattern: null,
  prompt: {
    instruction: REWRITE_INSTRUCTION,
    original: "I depend of this library.",
    type: "REWRITE",
  },
  type: "REWRITE",
};

const gradedRewrite: GradedAttempt = {
  attemptId: "attempt-rewrite",
  exercise: {
    acceptableAnswers: ["I depend on this library."],
    explanation: "'Depend' takes 'on'.",
    instruction: REWRITE_INSTRUCTION,
    original: "I depend of this library.",
    type: "REWRITE",
  },
  explanation: "'Depend' takes 'on'.",
  isCorrect: false,
};

const translation: PendingExercise = {
  id: "translation",
  pattern: dependOn,
  prompt: {
    instruction: "Translate the sentence into English.",
    sourceText: "Eu dependo desta biblioteca.",
    type: "TRANSLATION",
  },
  type: "TRANSLATION",
};

const renderExercises = async (
  exercises: NonNullable<
    Parameters<typeof createInMemoryAcademyClient>[0]
  >["exercises"],
  deployProfile: DeployProfile = "local",
  url = "/exercises"
) => {
  const client = createInMemoryAcademyClient({ exercises });
  render(
    <RouterProvider
      router={createAppRouter({
        academyClient: client,
        deployProfile,
        evaluationClient: createInMemoryEvaluationClient(),
        history: createMemoryHistory({ initialEntries: [url] }),
      })}
    />
  );
  const page = await screen.findByRole("main");
  return { client, page };
};

// What each item of a list says, its marks for screen readers included.
const itemsOf = (list: HTMLElement) =>
  within(list)
    .getAllByRole("listitem")
    .map((item) => item.textContent);

describe("/exercises before an Attempt", () => {
  it("lays the Exercise on the left page, and its pattern and the round on the right page", async () => {
    const { page } = await renderExercises({
      pending: [fillBlank, rewrite],
    });
    const worksheet = await within(page).findByRole("region", {
      name: BLANK_INSTRUCTION,
    });

    expect(
      within(worksheet).getByText(
        "Treino · exercício 1 de 2 · Complete a lacuna"
      )
    ).toBeVisible();
    expect(
      itemsOf(
        within(worksheet).getByRole("list", { name: "Exercícios desta rodada" })
      )
    ).toEqual(["Exercício 1: a fazer", "Exercício 2: a fazer"]);
    expect(
      within(worksheet).getByRole("heading", { level: 1 })
    ).toHaveAttribute("lang", "en");
    const answer = within(worksheet).getByRole("textbox", {
      name: "Sua resposta",
    });
    const sentence = answer.closest("p");
    expect(sentence).toHaveTextContent(
      "The release depends the database migration finishing first."
    );
    expect(sentence).toHaveAttribute("lang", "en");

    const notes = within(page).getByRole("region", { name: "Nos seus textos" });
    const pattern = within(notes).getByRole("region", { name: "O padrão" });
    expect(pattern).toHaveTextContent(
      "Preposições · vem do português · 6 vezes nos seus textos"
    );
    // AR-09: the pattern's example is usually the Exercise's answer.
    expect(pattern).not.toHaveTextContent("depend");
    const round = within(
      within(notes).getByRole("region", { name: "Nesta rodada" })
    ).getAllByRole("listitem");
    expect(round.map((item) => item.textContent)).toEqual([
      "1Complete a lacuna",
      "2Reescrita",
    ]);
    expect(round[0]).toHaveAttribute("aria-current", "step");
  });

  it("checks an answer only once there is one", async () => {
    const { client, page } = await renderExercises({
      graded: { blank: gradedBlank },
      pending: [fillBlank],
    });
    const check = await within(page).findByRole("button", {
      name: "Conferir",
    });
    expect(check).toBeDisabled();

    await userEvent.type(
      within(page).getByRole("textbox", { name: "Sua resposta" }),
      "of"
    );
    await userEvent.click(check);

    expect(client.attemptRequests).toEqual([
      { answer: "of", exerciseId: "blank" },
    ]);
  });

  it("asks a translation from the Portuguese sentence, answered in English", async () => {
    const { page } = await renderExercises({ pending: [translation] });
    const worksheet = await within(page).findByRole("region", {
      name: "Translate the sentence into English.",
    });

    expect(
      within(worksheet).getByText("Treino · exercício 1 de 1 · Tradução")
    ).toBeVisible();
    const source = within(worksheet).getByText(
      "“Eu dependo desta biblioteca.”"
    );
    expect(source.closest('[lang="en"]')).toBeNull();
    expect(
      within(worksheet).getByRole("textbox", { name: "Sua resposta" })
    ).toHaveAttribute("lang", "en");
  });
});

describe("/exercises after an Attempt", () => {
  it("strikes a wrong answer through, writes the right one above it and explains it", async () => {
    const { page } = await renderExercises({
      graded: { blank: gradedBlank },
      pending: [fillBlank, rewrite],
    });
    await userEvent.type(
      await within(page).findByRole("textbox", { name: "Sua resposta" }),
      "of"
    );
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );
    const worksheet = within(page).getByRole("region", {
      name: BLANK_INSTRUCTION,
    });

    const feedback = await within(worksheet).findByRole("region", {
      name: "Quase! A resposta certa é on.",
    });
    expect(within(worksheet).getByText("of").tagName).toBe("S");
    expect(within(worksheet).getByText("of").closest("p")).toHaveTextContent(
      "The release depends Sua resposta: of Resposta certa: on the database migration finishing first."
    );
    expect(feedback).toHaveTextContent(
      "The release depends on the database migration finishing first."
    );
    expect(feedback).toHaveTextContent(
      "'Depend' takes 'on': depend on something."
    );
    expect(within(feedback).getByText("Vem do português")).toBeVisible();
    expect(within(feedback).getByText("Preposições")).toBeVisible();
    expect(
      itemsOf(
        within(worksheet).getByRole("list", { name: "Exercícios desta rodada" })
      )
    ).toEqual(["Exercício 1: errado", "Exercício 2: a fazer"]);
    expect(within(worksheet).getByText("Próximo: reescrita")).toBeVisible();

    const notes = within(page).getByRole("region", { name: "Nos seus textos" });
    const [answered] = within(
      within(notes).getByRole("region", { name: "Nesta rodada" })
    ).getAllByRole("listitem");
    expect(answered).toHaveTextContent("1Complete a lacuna: errado");
    expect(answered).toHaveAttribute("aria-current", "step");
    const pattern = within(notes).getByRole("region", { name: "O padrão" });
    expect(within(pattern).getByText("depend of").tagName).toBe("S");
    expect(
      within(pattern).getByText("depend on").closest("[lang]")
    ).toHaveAttribute("lang", "en");
    expect(pattern).toHaveTextContent("Erro: depend of Correção: depend on");
    expect(pattern).toHaveTextContent(
      "Preposições · vem do português · 6 vezes nos seus textos"
    );
  });

  // #424: the pattern in the Learner's own texts, after the Attempt only, as O padrão's example
  // (AR-09): the sentence where it last appeared and the other texts where it did.
  it("shows where the pattern appeared in the Learner's texts once the Exercise is answered", async () => {
    const { page } = await renderExercises({
      graded: { blank: gradedBlank },
      pending: [fillBlank, rewrite],
    });
    const notes = await within(page).findByRole("region", {
      name: "Nos seus textos",
    });
    expect(notes).not.toHaveTextContent("event bus");
    expect(
      within(notes).queryByRole("region", { name: "Onde ele apareceu" })
    ).not.toBeInTheDocument();

    await userEvent.type(
      within(page).getByRole("textbox", { name: "Sua resposta" }),
      "of"
    );
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );
    await within(page).findByRole("region", {
      name: "Quase! A resposta certa é on.",
    });

    const origin = within(notes).getByRole("region", {
      name: "No seu pull request de hoje",
    });
    const quote = within(origin).getByText("depended of").closest("blockquote");
    expect(quote).toHaveAttribute("lang", "en");
    expect(quote).toHaveTextContent(
      "Before, the profile service Erro: depended of Correção: depended on the event bus."
    );
    expect(within(origin).getByText("depended of").tagName).toBe("MARK");
    const where = within(notes).getByRole("region", {
      name: "Onde ele apareceu",
    });
    expect(itemsOf(within(where).getByRole("list"))).toEqual([
      "depends of Prompt · há 4 dias",
      "depending of Issue · há 9 dias",
    ]);
    expect(within(where).getByText("Prompt")).toHaveAttribute("lang", "en");
    expect(within(origin).getByText("pull request")).toHaveAttribute(
      "lang",
      "en"
    );
  });

  // A Naturalness Note is no Error (CONTEXT.md): its span and the natural phrasing say so.
  it("reads a Dica de naturalidade's span as how the Learner wrote it, not as an Error", async () => {
    const naturalness: PendingExercise = {
      ...fillBlank,
      pattern: {
        ...dependOn,
        category: "UNNATURAL_PHRASING",
        occurrences: [
          {
            correction: "decide on",
            evaluatedAt: daysAgo(0),
            original: "make a decision about",
            textKind: "other",
          },
        ],
        sentence: {
          after: " the cache.",
          before: "We need to ",
          span: "make a decision about",
        },
      },
    };
    const { page } = await renderExercises({
      graded: { blank: gradedBlank },
      pending: [naturalness],
    });
    await userEvent.type(
      await within(page).findByRole("textbox", { name: "Sua resposta" }),
      "of"
    );
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );
    await within(page).findByRole("region", {
      name: "Quase! A resposta certa é on.",
    });
    const notes = within(page).getByRole("region", { name: "Nos seus textos" });

    const quote = within(notes)
      .getByText("make a decision about")
      .closest("blockquote");
    expect(quote).toHaveTextContent(
      "We need to Como você escreveu: make a decision about Mais natural: decide on the cache."
    );
    expect(
      within(notes).getByRole("region", { name: "O padrão" })
    ).toHaveTextContent(
      "Como você escreveu: depend of Mais natural: depend on"
    );
  });

  it("shows the span alone when its sentence is not found, under its Text Kind and day", async () => {
    const issueOnly: PendingExercise = {
      ...fillBlank,
      pattern: {
        ...dependOn,
        occurrences: [
          {
            correction: "depending on",
            evaluatedAt: daysAgo(1),
            original: "depending of",
            textKind: "issue",
          },
        ],
        sentence: null,
      },
    };
    const { page } = await renderExercises({
      graded: { blank: gradedBlank },
      pending: [issueOnly],
    });
    await userEvent.type(
      await within(page).findByRole("textbox", { name: "Sua resposta" }),
      "of"
    );
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );
    await within(page).findByRole("region", {
      name: "Quase! A resposta certa é on.",
    });
    const notes = within(page).getByRole("region", { name: "Nos seus textos" });

    expect(
      within(notes).getByRole("region", { name: "Na sua issue de ontem" })
    ).toHaveTextContent("Erro: depending of Correção: depending on");
    expect(
      within(notes).queryByRole("region", { name: "Onde ele apareceu" })
    ).not.toBeInTheDocument();
  });

  it("keeps the template's own spacing around the blank", async () => {
    const template = "Which version does the build depend ______?";
    const { page } = await renderExercises({
      graded: {
        blank: {
          ...gradedBlank,
          exercise: { ...gradedBlank.exercise, template },
        } as GradedAttempt,
      },
      pending: [
        {
          ...fillBlank,
          prompt: {
            instruction: BLANK_INSTRUCTION,
            template,
            type: "FILL_BLANK",
          },
        },
      ],
    });
    await userEvent.type(
      await within(page).findByRole("textbox", { name: "Sua resposta" }),
      "of"
    );
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );

    const feedback = await within(page).findByRole("region", {
      name: "Quase! A resposta certa é on.",
    });
    expect(feedback).toHaveTextContent(
      "Which version does the build depend on?"
    );
    expect(within(page).getByText("of").closest("p")).toHaveTextContent(
      "Which version does the build depend Sua resposta: of Resposta certa: on?"
    );
  });

  it("writes a right answer back as the answer key spells it", async () => {
    // "on" is the second acceptable answer: the one the Learner's answer matched comes back.
    const { page } = await renderExercises({
      graded: {
        blank: {
          ...gradedBlank,
          exercise: {
            ...gradedBlank.exercise,
            acceptableAnswers: ["upon", "on"],
          },
          isCorrect: true,
        } as GradedAttempt,
      },
      pending: [fillBlank],
    });
    const answer = await within(page).findByRole("textbox", {
      name: "Sua resposta",
    });
    // A phone's keyboard capitalizes the first letter of a field unless told otherwise.
    expect(answer).toHaveAttribute("autocapitalize", "none");
    await userEvent.type(answer, "On.");
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );

    expect(
      await within(page).findByRole("region", { name: "Certo!" })
    ).toHaveTextContent(
      "The release depends on the database migration finishing first."
    );
  });

  it("speaks the Portuguese labels of an English sentence in Portuguese", async () => {
    const { page } = await renderExercises({
      graded: { blank: gradedBlank },
      pending: [fillBlank],
    });
    const answer = await within(page).findByRole("textbox", {
      name: "Sua resposta",
    });
    expect(
      document.querySelector(
        `[id="${answer.getAttribute("aria-labelledby") ?? ""}"]`
      )
    ).toHaveAttribute("lang", "pt-BR");
    await userEvent.type(answer, "of");
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );

    await within(page).findByRole("region", {
      name: "Quase! A resposta certa é on.",
    });
    expect(within(page).getByText("Sua resposta:")).toHaveAttribute(
      "lang",
      "pt-BR"
    );
    expect(within(page).getByText("Resposta certa:")).toHaveAttribute(
      "lang",
      "pt-BR"
    );
  });

  it("keeps the Exercise and its answer when checking it fails", async () => {
    const { client, page } = await renderExercises({
      graded: {},
      pending: [fillBlank],
    });
    await userEvent.type(
      await within(page).findByRole("textbox", { name: "Sua resposta" }),
      "of"
    );
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );

    expect(await within(page).findByRole("alert")).toHaveTextContent(
      "Algo deu errado. Tente de novo."
    );
    const worksheet = within(page).getByRole("region", {
      name: BLANK_INSTRUCTION,
    });
    expect(
      within(worksheet).getByRole("textbox", { name: "Sua resposta" })
    ).toHaveValue("of");
    await userEvent.click(
      within(worksheet).getByRole("button", { name: "Conferir" })
    );
    expect(client.attemptRequests).toEqual([
      { answer: "of", exerciseId: "blank" },
      { answer: "of", exerciseId: "blank" },
    ]);
  });

  it("goes on to the next Exercise of the round", async () => {
    const { page } = await renderExercises({
      graded: { blank: gradedBlank },
      pending: [fillBlank, rewrite],
    });
    await userEvent.type(
      await within(page).findByRole("textbox", { name: "Sua resposta" }),
      "of"
    );
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );
    await userEvent.click(
      await within(page).findByRole("button", { name: "Continuar" })
    );

    const worksheet = await within(page).findByRole("region", {
      name: REWRITE_INSTRUCTION,
    });
    expect(
      within(worksheet).getByText("Treino · exercício 2 de 2 · Reescrita")
    ).toBeVisible();
    expect(
      within(worksheet).getByRole("textbox", { name: "Sua resposta" })
    ).toHaveValue("");
    const notes = within(page).getByRole("region", { name: "Nos seus textos" });
    expect(
      within(notes).queryByRole("region", { name: "O padrão" })
    ).not.toBeInTheDocument();
  });

  it("marks the words a rewrite got wrong and writes the right ones in pen", async () => {
    const { page } = await renderExercises({
      graded: { rewrite: gradedRewrite },
      pending: [rewrite],
    });
    await userEvent.type(
      await within(page).findByRole("textbox", { name: "Sua resposta" }),
      "I rely on this library."
    );
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );

    const feedback = await within(page).findByRole("region", {
      name: "Quase! Veja a resposta certa.",
    });
    expect(feedback).toHaveTextContent("I depend on this library.");
    expect(
      [...page.querySelectorAll("del")].map((part) => part.textContent)
    ).toEqual(["rely"]);
    expect(
      [...page.querySelectorAll("ins")].map((part) => part.textContent)
    ).toEqual(["depend"]);
  });

  it("strikes the whole rewrite when only its punctuation is wrong", async () => {
    const { page } = await renderExercises({
      graded: {
        rewrite: {
          ...gradedRewrite,
          exercise: {
            ...gradedRewrite.exercise,
            acceptableAnswers: ["However, I think we should wait."],
          },
        } as GradedAttempt,
      },
      pending: [rewrite],
    });
    await userEvent.type(
      await within(page).findByRole("textbox", { name: "Sua resposta" }),
      "However I think we should wait."
    );
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );

    await within(page).findByRole("region", {
      name: "Quase! Veja a resposta certa.",
    });
    expect(
      [...page.querySelectorAll("del")].map((part) => part.textContent)
    ).toEqual(["However I think we should wait."]);
    expect(
      [...page.querySelectorAll("ins")].map((part) => part.textContent)
    ).toEqual(["However, I think we should wait."]);
  });

  it("strikes a wrong choice through and shows the right one", async () => {
    const { client, page } = await renderExercises({
      graded: { choice: gradedChoice(false) },
      pending: [multipleChoice],
    });
    await userEvent.click(
      await within(page).findByRole("radio", {
        name: "I depend of this library.",
      })
    );
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );

    expect(client.attemptRequests).toEqual([
      { answer: "0", exerciseId: "choice" },
    ]);
    const options = await within(page).findByRole("list", { name: "Opções" });
    expect(within(options).getByText("I depend of this library.").tagName).toBe(
      "S"
    );
    expect(itemsOf(options)).toEqual([
      "aSua resposta: I depend of this library.",
      "bResposta certa: I depend on this library.",
    ]);
    const feedback = within(page).getByRole("region", {
      name: "Quase! Veja a resposta certa.",
    });
    expect(feedback).toHaveTextContent("I depend on this library.");
    // This pattern carries no L1 Transfer and came back once.
    expect(
      within(feedback).queryByText("Vem do português")
    ).not.toBeInTheDocument();
    expect(
      within(page).getByRole("region", { name: "O padrão" })
    ).toHaveTextContent("Preposições · 1 vez nos seus textos");
  });

  it("ticks a right answer and closes the round after its last Exercise", async () => {
    const { page } = await renderExercises({
      graded: { choice: gradedChoice(true) },
      pending: [multipleChoice],
    });
    await userEvent.click(
      await within(page).findByRole("radio", {
        name: "I depend on this library.",
      })
    );
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );

    expect(
      await within(page).findByRole("region", { name: "Certo!" })
    ).toHaveTextContent("Use 'depend on', not 'depend of'.");
    expect(
      itemsOf(
        within(page).getByRole("list", { name: "Exercícios desta rodada" })
      )
    ).toEqual(["Exercício 1: certo"]);
    expect(within(page).queryByText(/Próximo/u)).not.toBeInTheDocument();

    await userEvent.click(
      within(page).getByRole("button", { name: "Concluir" })
    );

    expect(
      await within(page).findByRole("heading", { name: "Rodada concluída" })
    ).toBeVisible();
    expect(page).toHaveTextContent("Você acertou 1 de 1.");
    expect(
      within(page).getByRole("button", { name: "Gerar mais exercícios" })
    ).toBeVisible();
    const notes = within(page).getByRole("region", { name: "Nos seus textos" });
    expect(
      itemsOf(
        within(
          within(notes).getByRole("region", { name: "Nesta rodada" })
        ).getByRole("list")
      )
    ).toEqual(["1Múltipla escolha: certo"]);
  });
});

describe("/exercises explanation", () => {
  it("explains a wrong answer on request, and the grade stands", async () => {
    const { page } = await renderExercises({
      explanation: "'Depend' always takes 'on' in English.",
      graded: { choice: gradedChoice(false) },
      pending: [multipleChoice],
    });
    await userEvent.click(
      await within(page).findByRole("radio", {
        name: "I depend of this library.",
      })
    );
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );
    await userEvent.click(
      await within(page).findByRole("button", {
        name: "Explicar minha resposta",
      })
    );

    expect(
      await within(page).findByText("'Depend' always takes 'on' in English.")
    ).toBeVisible();
    expect(
      within(page).getByRole("region", {
        name: "Quase! Veja a resposta certa.",
      })
    ).toBeVisible();
  });

  it("says the grade stands when the explanation fails", async () => {
    const { page } = await renderExercises({
      explanation: new AcademyRequestError(502, {
        error:
          "We couldn't explain this answer right now. Your grade is unaffected — try again.",
      }),
      graded: { choice: gradedChoice(false) },
      pending: [multipleChoice],
    });
    await userEvent.click(
      await within(page).findByRole("radio", {
        name: "I depend of this library.",
      })
    );
    await userEvent.click(
      within(page).getByRole("button", { name: "Conferir" })
    );
    await userEvent.click(
      await within(page).findByRole("button", {
        name: "Explicar minha resposta",
      })
    );

    expect(await within(page).findByRole("alert")).toHaveTextContent(
      "Não deu para explicar esta resposta agora. A correção continua valendo."
    );
  });
});

describe("/exercises with nothing pending", () => {
  it("generates a round", async () => {
    const { client, page } = await renderExercises({
      generated: [multipleChoice],
      pending: [],
    });
    expect(
      await within(page).findByRole("heading", {
        name: "Nenhum exercício para fazer agora",
      })
    ).toBeVisible();
    await userEvent.click(
      within(page).getByRole("button", { name: "Gerar exercícios" })
    );

    expect(
      await within(page).findByText(
        "Treino · exercício 1 de 1 · Múltipla escolha"
      )
    ).toBeVisible();
    expect(client.generationRequests).toEqual([{}]);
  });

  it("says to write first when no Mistake Pattern exists yet", async () => {
    const { page } = await renderExercises({
      generated: new AcademyRequestError(422, {
        error:
          "No mistake patterns yet — write something first to get personalized exercises.",
      }),
      pending: [],
    });
    await userEvent.click(
      await within(page).findByRole("button", { name: "Gerar exercícios" })
    );

    expect(await within(page).findByRole("alert")).toHaveTextContent(
      "Ainda não há padrões de erro para treinar aqui. Escreva um texto primeiro para ganhar exercícios feitos dos seus erros."
    );
    expect(
      within(page).getByRole("button", { name: "Tentar de novo" })
    ).toBeVisible();
  });

  it("asks to wait when requests come too fast", async () => {
    const { page } = await renderExercises({
      generated: new AcademyRequestError(429, {
        error: "Too many requests. Try again in a minute.",
      }),
      pending: [],
    });
    await userEvent.click(
      await within(page).findByRole("button", { name: "Gerar exercícios" })
    );

    expect(await within(page).findByRole("alert")).toHaveTextContent(
      "Muitos pedidos em pouco tempo. Espere um pouco e tente de novo."
    );
  });

  it("points to Configurações when the Trainer has no key", async () => {
    const { page } = await renderExercises({
      generated: new AcademyRequestError(401, {
        code: "AI_KEY_REQUIRED",
        error: "Set up your AI key to get feedback.",
      }),
      pending: [],
    });
    await userEvent.click(
      await within(page).findByRole("button", { name: "Gerar exercícios" })
    );

    expect(await within(page).findByRole("alert")).toHaveTextContent(
      "Para gerar exercícios e explicações, falta uma chave de IA."
    );
    expect(
      within(page).getByRole("link", { name: "Configurar uma chave" })
    ).toHaveAttribute("href", "/settings");
  });

  // In the hosted profile the browser holds the key, and the notice opens the key page
  // (docs/adr/0034).
  it("points to the key page when the hosted browser holds no key", async () => {
    const { page } = await renderExercises(
      { generated: new MissingAIKeyError(), pending: [] },
      "hosted"
    );
    await userEvent.click(
      await within(page).findByRole("button", { name: "Gerar exercícios" })
    );

    expect(await within(page).findByRole("alert")).toHaveTextContent(
      "Para gerar exercícios e explicações, falta uma chave de IA."
    );
    expect(
      within(page).getByRole("link", { name: "Configurar uma chave" })
    ).toHaveAttribute("href", "/settings");
  });
});

// Progresso's chart opens the Exercises of one Error Category (#495).
describe("/exercises of one Error Category", () => {
  it("resumes only the pending Exercises of that category", async () => {
    const { page } = await renderExercises(
      { pending: [fillBlank] },
      "local",
      "/exercises?category=Preposition"
    );

    expect(await within(page).findByText(BLANK_INSTRUCTION)).toBeVisible();
    expect(page).toHaveTextContent("Só erros de preposição.");
  });

  it("offers a round of that category when none is pending", async () => {
    const { client, page } = await renderExercises(
      { generated: [fillBlank], pending: [fillBlank] },
      "local",
      "/exercises?category=Spelling"
    );
    await userEvent.click(
      await within(page).findByRole("button", { name: "Gerar exercícios" })
    );

    expect(client.generationRequests).toStrictEqual([
      { errorCategory: "Spelling" },
    ]);
  });
});
