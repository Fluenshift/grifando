// Configurações in the local profile: the models the server's keys run (GET /api/setup, #273) on
// its left page, and the facts FR-24 lists on its right page, in Portuguese (docs/adr/0048). The
// old Setup & privacy page leads here in both profiles (docs/adr/0046, decision 3.1, #407).
import type { DeployProfile, SetupStatus } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { createAppRouter } from "../router";

const SETUP: SetupStatus = {
  configured: true,
  dataLocation: "/data/local.db",
  model: "openai/gpt-5.6-terra",
  provider: "OpenRouter",
  rubricVersion: "1",
};

const SHARED_KEY = "Usa a mesma chave do OpenRouter da Avaliação.";

const renderAt = (
  path: string,
  setupStatus: SetupStatus = SETUP,
  deployProfile: DeployProfile = "local"
) => {
  const router = createAppRouter({
    deployProfile,
    evaluationClient: createInMemoryEvaluationClient({ setupStatus }),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(<RouterProvider router={router} />);
  return router;
};

const listItems = (container: HTMLElement) =>
  within(container)
    .getAllByRole("listitem")
    .map((item) => item.textContent);

describe("Configurações in the local profile", () => {
  test("names the Judge's model and asks for its key when the server holds none", async () => {
    renderAt("/settings", { ...SETUP, configured: false });

    const models = await screen.findByRole("region", {
      name: "Modelos de IA",
    });
    expect(models).toHaveTextContent("Configurações");
    expect(
      within(models).getByText(
        "Nesta instalação local, as chaves de IA ficam na configuração do servidor."
      )
    ).toBeVisible();
    const evaluation = within(models).getByRole("region", {
      name: "Avaliação",
    });
    expect(within(evaluation).getByText("Falta configurar")).toBeVisible();
    expect(evaluation).toHaveTextContent("OpenRouter · openai/gpt-5.6-terra");
    expect(evaluation).toHaveTextContent(
      "Defina OPENROUTER_API_KEY no ambiente do servidor e reinicie."
    );
    expect(within(evaluation).getByText("OPENROUTER_API_KEY").tagName).toBe(
      "CODE"
    );
    expect(within(models).queryByRole("button")).not.toBeInTheDocument();
    expect(within(models).queryByRole("textbox")).not.toBeInTheDocument();
  });

  test("says when the Judge's model is ready", async () => {
    renderAt("/settings");

    const evaluation = await screen.findByRole("region", {
      name: "Avaliação",
    });
    expect(within(evaluation).getByText("Pronta")).toBeVisible();
    expect(evaluation).toHaveTextContent("OpenRouter · openai/gpt-5.6-terra");
    expect(evaluation).not.toHaveTextContent("reinicie");
  });

  // The Academy runs on a second key, which the server holds too (docs/adr/0012, #273).
  test("asks for the Trainer's key when the server holds none", async () => {
    renderAt("/settings", { ...SETUP, trainer: { configured: false } });

    const trainer = await screen.findByRole("region", { name: "Treino" });
    expect(within(trainer).getByText("Falta configurar")).toBeVisible();
    expect(trainer).toHaveTextContent(
      "Defina ANTHROPIC_API_KEY, OPENROUTER_API_KEY ou GEMINI_API_KEY com AI_PROVIDER=gemini no ambiente do servidor e reinicie."
    );
  });

  test("shows no Trainer when the server reports none", async () => {
    renderAt("/settings");

    await screen.findByRole("region", { name: "Avaliação" });
    expect(
      screen.queryByRole("region", { name: "Treino" })
    ).not.toBeInTheDocument();
  });

  // Practice writing reaches the Trainer's provider, and once the Learner has practiced, every
  // Evaluation does too (docs/adr/0041).
  test("names the Trainer's model and what the Trainer sends its provider", async () => {
    renderAt("/settings", {
      ...SETUP,
      trainer: {
        configured: true,
        model: "claude-sonnet-5",
        provider: "Anthropic",
      },
    });

    const trainer = await screen.findByRole("region", { name: "Treino" });
    expect(within(trainer).getByText("Pronto")).toBeVisible();
    expect(trainer).toHaveTextContent("Anthropic · claude-sonnet-5");
    expect(trainer).not.toHaveTextContent(SHARED_KEY);
    expect(
      listItems(screen.getByRole("region", { name: "Privacidade" }))
    ).toStrictEqual([
      "Nada é enviado enquanto você digita. Avaliar um texto envia o texto inteiro ao provedor OpenRouter.",
      "O Treino envia ao provedor Anthropic os textos de treino e, depois que você treina, todas as avaliações também.",
      "As avaliações ficam neste computador, em /data/local.db, até você apagá-las. Os dados locais não têm cópia de segurança.",
      "As chaves dos provedores ficam no servidor. Depois do envio, vale a política de dados do provedor.",
      "Os prompts coletados dos seus agentes de código ficam neste computador até você avaliar ou deixar cada um de lado.",
      "Sua voz não sai do navegador nem é guardada: de Falar, só vai ao provedor o texto que você manda avaliar.",
      "Este app funciona só em localhost e não tem autenticação.",
    ]);
  });

  test("states the local facts without the Trainer when the Trainer has no key", async () => {
    renderAt("/settings", { ...SETUP, trainer: { configured: false } });

    const privacy = await screen.findByRole("region", { name: "Privacidade" });
    expect(listItems(privacy)).toStrictEqual([
      "Nada é enviado enquanto você digita. Avaliar um texto envia o texto inteiro ao provedor OpenRouter.",
      "As avaliações ficam neste computador, em /data/local.db, até você apagá-las. Os dados locais não têm cópia de segurança.",
      "As chaves dos provedores ficam no servidor. Depois do envio, vale a política de dados do provedor.",
      "Os prompts coletados dos seus agentes de código ficam neste computador até você avaliar ou deixar cada um de lado.",
      "Sua voz não sai do navegador nem é guardada: de Falar, só vai ao provedor o texto que você manda avaliar.",
      "Este app funciona só em localhost e não tem autenticação.",
    ]);
    expect(privacy).toHaveAttribute("id", "privacidade");
    expect(within(privacy).getByText("/data/local.db").tagName).toBe("CODE");
    expect(
      within(privacy).queryByRole("button", { name: "Apagar meus dados" })
    ).not.toBeInTheDocument();
  });

  test("says the Trainer shares the Judge's OpenRouter key", async () => {
    renderAt("/settings", {
      ...SETUP,
      trainer: {
        configured: true,
        model: "google/gemini-3.5-flash",
        provider: "OpenRouter",
      },
    });

    const trainer = await screen.findByRole("region", { name: "Treino" });
    expect(trainer).toHaveTextContent(SHARED_KEY);
  });

  test("does not claim a shared key when the Judge is not on OpenRouter", async () => {
    renderAt("/settings", {
      ...SETUP,
      provider: "Anthropic",
      trainer: {
        configured: true,
        model: "google/gemini-3.5-flash",
        provider: "OpenRouter",
      },
    });

    const trainer = await screen.findByRole("region", { name: "Treino" });
    expect(trainer).not.toHaveTextContent(SHARED_KEY);
  });

  test("brings the old Setup & privacy page to Configurações", async () => {
    const router = renderAt("/setup");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Modelos de IA" })
    ).toBeVisible();
    expect(router.state.location.pathname).toBe("/settings");
  });

  test("brings the hosted profile's old Setup & privacy page to its Configurações", async () => {
    const router = renderAt("/setup", SETUP, "hosted");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Sua chave de IA" })
    ).toBeVisible();
    expect(router.state.location.pathname).toBe("/settings");
    expect(
      screen.queryByText(
        "Este app funciona só em localhost e não tem autenticação."
      )
    ).not.toBeInTheDocument();
  });
});
