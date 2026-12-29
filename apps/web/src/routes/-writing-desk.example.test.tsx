// The example Evaluation on the Writing Desk before a provider is set (#497).
import type { DeployProfile } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";

import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { saveAIKey } from "../features/settings/ai-key-store";
import { createAppRouter } from "../router";

const renderDesk = async (
  deployProfile: DeployProfile,
  configured: boolean
) => {
  const evaluationClient = createInMemoryEvaluationClient({
    setupStatus: {
      configured,
      dataLocation: "/data/local.db",
      model: "openai/gpt-5.6-terra",
      provider: "OpenRouter",
      rubricVersion: "1",
    },
  });
  const router = createAppRouter({
    deployProfile,
    evaluationClient,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole("region", { name: "Correções" });
  return evaluationClient;
};

afterEach(() => {
  localStorage.clear();
});

describe("Writing Desk example", () => {
  test.each(["local", "hosted"] as const)(
    "shows a marked example in the %s profile while no key is set, and stores nothing",
    async (deployProfile) => {
      const client = await renderDesk(deployProfile, false);

      const page = screen.getByRole("region", { name: "Texto de exemplo" });
      expect(page).toHaveTextContent("Pull request · Exemplo");
      expect(page).toHaveTextContent("não entra no Histórico nem no Progresso");
      expect(
        screen.getByRole("list", { name: "Erros e sugestões" })
      ).toHaveTextContent("depends on");
      expect(
        screen.queryByRole("link", { name: "Abrir avaliação" })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Revisar este texto" })
      ).not.toBeInTheDocument();
      expect(await client.listEvaluations()).toStrictEqual([]);
    }
  );

  test.each(["local", "hosted"] as const)(
    "shows no example in the %s profile once a key is set",
    async (deployProfile) => {
      saveAIKey({ apiKey: "sk-or-test", provider: "openrouter" });
      await renderDesk(deployProfile, true);

      expect(screen.getByRole("region", { name: "Seu texto" })).toBeVisible();
      expect(screen.queryByText(/Exemplo/u)).not.toBeInTheDocument();
    }
  );
});
