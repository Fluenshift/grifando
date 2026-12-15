import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

import { EvaluationRequestError } from "../features/evaluations/evaluation-client";
import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";

describe("the Writing Desk's notices", () => {
  test("a network failure gives connection guidance without showing private causes", async () => {
    const user = userEvent.setup();
    const router = createAppRouter({
      evaluationClient: createInMemoryEvaluationClient({
        attempts: [
          {
            error: new TypeError("private-network-cause"),
            kind: "failure",
          },
        ],
      }),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });

    render(<RouterProvider router={router} />);

    const input = await screen.findByRole("textbox", {
      name: "Texto em inglês",
    });
    await user.type(input, "Explain this failure.");
    await user.click(screen.getByRole("button", { name: "Avaliar" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "Não foi possível falar com o servidor. Confira a conexão e tente de novo."
    );
    expect(alert).not.toHaveTextContent("private-network-cause");
    expect(input).toHaveValue("Explain this failure.");
  });

  test("a provider timeout explains the delay without discarding the draft", async () => {
    const writingSample = "  Explain this failure.  ";
    const user = userEvent.setup();
    const router = createAppRouter({
      evaluationClient: createInMemoryEvaluationClient({
        attempts: [
          {
            error: new EvaluationRequestError(
              new Response(null, { status: 504 }),
              { code: "provider-timeout", retryable: true }
            ),
            kind: "failure",
          },
        ],
      }),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });

    render(<RouterProvider router={router} />);

    const input = await screen.findByRole("textbox", {
      name: "Texto em inglês",
    });
    await user.type(input, writingSample);
    await user.click(screen.getByRole("button", { name: "Avaliar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "O provedor demorou demais. Espere um pouco e tente de novo."
    );
    expect(input).toHaveValue(writingSample);
    expect(
      screen.getByRole("button", { name: "Tentar de novo" })
    ).toBeEnabled();
  });

  test.each([
    [
      "provider-unavailable",
      503,
      "O provedor está fora do ar por um momento. Espere um pouco e tente de novo.",
    ],
    [
      "forbidden",
      403,
      "O servidor bloqueou este pedido. Abra o app pelo endereço local.",
    ],
    [
      "configuration-missing",
      503,
      "A configuração do provedor está incompleta. Abra a configuração para continuar.",
    ],
    [
      "provider-rate-limited",
      429,
      "O provedor está limitando os pedidos. Espere um pouco e tente de novo.",
    ],
    [
      "provider-credits-exhausted",
      402,
      "Acabaram os créditos da OpenRouter ou o limite da chave. Confira o saldo e o limite.",
    ],
    [
      "provider-rejected",
      502,
      "O provedor recusou este pedido. Confira os logs do servidor antes de tentar de novo.",
    ],
    [
      "invalid-assessment",
      502,
      "O provedor devolveu uma avaliação inválida. Tente mais uma vez; se repetir, confira os logs do servidor.",
    ],
    [
      "persistence-failure",
      500,
      "Não foi possível salvar a avaliação. Confira o armazenamento do servidor antes de tentar de novo.",
    ],
    [
      "provider-output-incomplete",
      502,
      "O provedor parou antes de terminar. Tente mais uma vez; se repetir, use um texto mais curto.",
    ],
  ])(
    "%s failures show actionable feedback while preserving the draft",
    async (code, status, message) => {
      const writingSample = "Explain this failure.";
      const user = userEvent.setup();
      const router = createAppRouter({
        evaluationClient: createInMemoryEvaluationClient({
          attempts: [
            {
              error: new EvaluationRequestError(
                new Response(null, { status }),
                { code, retryable: status >= 500 }
              ),
              kind: "failure",
            },
          ],
        }),
        history: createMemoryHistory({ initialEntries: ["/"] }),
      });

      render(<RouterProvider router={router} />);

      const input = await screen.findByRole("textbox", {
        name: "Texto em inglês",
      });
      await user.type(input, writingSample);
      await user.click(screen.getByRole("button", { name: "Avaliar" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(message);
      expect(input).toHaveValue(writingSample);
      expect(input).toHaveAccessibleDescription(/Seu texto continua aqui/u);
      expect(
        screen.getByRole("button", { name: "Tentar de novo" })
      ).toBeEnabled();
    }
  );

  test("keeps evaluation disabled until the provider is configured", async () => {
    const evaluateWriting = vi.fn();
    const user = userEvent.setup();
    const baseClient = createInMemoryEvaluationClient({
      setupStatus: {
        configured: false,
        dataLocation: "/data/local.db",
        model: "openai/gpt-5.6-terra",
        provider: "OpenRouter",
        rubricVersion: "1",
      },
    });
    const router = createAppRouter({
      evaluationClient: { ...baseClient, evaluateWriting },
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });

    render(<RouterProvider router={router} />);

    await user.type(
      await screen.findByRole("textbox", { name: "Texto em inglês" }),
      "Check this."
    );
    expect(screen.getByRole("button", { name: "Avaliar" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Falta configurar o provedor."
    );
    expect(
      screen.getByRole("link", { name: "Abrir Configurações" })
    ).toHaveAttribute("href", "/settings");
    expect(evaluateWriting).not.toHaveBeenCalled();
  });

  test("a no-English outcome keeps the exact sample and explains what is required", async () => {
    const writingSample = "  npm --version\n42  ";
    const user = userEvent.setup();
    const router = createAppRouter({
      evaluationClient: createInMemoryEvaluationClient({
        attempts: [{ kind: "no-english" }],
      }),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });

    render(<RouterProvider router={router} />);

    const input = await screen.findByRole("textbox", {
      name: "Texto em inglês",
    });
    await user.type(input, writingSample);
    await user.click(screen.getByRole("button", { name: "Avaliar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Inclua texto em inglês antes de avaliar."
    );
    expect(input).toHaveValue(writingSample);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription(/Inclua texto em inglês/u);
    expect(screen.getByRole("button", { name: "Avaliar" })).toBeEnabled();
    expect(
      screen.getByRole("heading", { level: 1, name: "Novo texto" })
    ).toBeInTheDocument();
  });

  test("a retryable failure preserves exact writing and can succeed", async () => {
    const writingSample = "  Check this writing without changing spacing.  ";
    const user = userEvent.setup();
    const router = createAppRouter({
      evaluationClient: createInMemoryEvaluationClient({
        attempts: [
          { error: new Error("Provider unavailable"), kind: "failure" },
          {
            correctedText: { kind: "submitted-writing" },
            detail: {
              band: "Natural",
              evaluatedAt: "2026-09-01T12:00:00.000Z",
              evaluatedEnglishWordCount: 6,
              findings: [],
              model: "openai/gpt-5.6-terra",
              provider: "OpenRouter",
              rubricVersion: "1",
              score: 100,
              suggestions: [],
              summary: "No errors found.",
            },
            kind: "created",
          },
        ],
      }),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });

    render(<RouterProvider router={router} />);

    const input = await screen.findByRole("textbox", {
      name: "Texto em inglês",
    });
    await user.type(input, writingSample);
    await user.click(screen.getByRole("button", { name: "Avaliar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A avaliação falhou. Seu texto continua aqui."
    );
    expect(input).toHaveValue(writingSample);
    expect(input).toHaveAccessibleDescription(/A avaliação falhou/u);
    expect(
      screen.getByRole("button", { name: "Tentar de novo" })
    ).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
    await waitFor(() => {
      expect(input).toHaveValue("");
    });
    expect(
      within(screen.getByRole("region", { name: "Seu texto" })).getByTestId(
        "marked-text"
      ).textContent
    ).toBe(writingSample);
  });
});
