// Configurações in the hosted profile, its right page: what the hosted profile stores, what it
// sends out, how long it keeps it and how to delete it all (HR-08, docs/adr/0036), in Portuguese
// with its English version a click away (docs/adr/0048, decision 4), and "Apagar meus dados"
// (docs/adr/0032). The old privacy page leads here (docs/adr/0046, decision 3.1, #407), and the
// header links Configurações alone in both profiles.
import type { DeployProfile } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AcademyRequestError } from "../features/academy/academy-client";
import { createInMemoryAcademyClient } from "../features/academy/in-memory-academy-client";
import type { InMemoryAcademyClient } from "../features/academy/in-memory-academy-client";
import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { getStoredAIKey, saveAIKey } from "../features/settings/ai-key-store";
import { createAppRouter } from "../router";

const FAILURE =
  "Não deu para apagar seus dados agora. Tente de novo em um minuto.";
const WARNING =
  "Isso apaga para sempre tudo o que guardamos de você e tira sua chave de IA deste navegador. Não dá para desfazer.";
const RATE_LIMITED =
  "Muitos pedidos em pouco tempo. Espere um pouco e tente de novo.";

const renderAt = (
  path: string,
  {
    academyClient = createInMemoryAcademyClient(),
    deployProfile = "hosted",
  }: {
    readonly academyClient?: InMemoryAcademyClient;
    readonly deployProfile?: DeployProfile;
  } = {}
) => {
  const router = createAppRouter({
    academyClient,
    deployProfile,
    evaluationClient: createInMemoryEvaluationClient({
      setupStatus: {
        configured: false,
        dataLocation: "/data/pglite",
        model: "openai/gpt-5.6-terra",
        provider: "OpenRouter",
        rubricVersion: "1",
      },
    }),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(<RouterProvider router={router} />);
  return router;
};

const paragraphs = (container: HTMLElement) =>
  within(container)
    .getAllByRole("paragraph")
    .map((paragraph) => paragraph.textContent);

// The full reload that follows a deletion, recorded instead of performed.
const recordReloads = () => {
  const assign = vi.fn<(url: string) => void>();
  vi.stubGlobal("location", { assign });
  return assign;
};

const confirmDeletion = async () => {
  await userEvent.click(
    await screen.findByRole("button", { name: "Apagar meus dados" })
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Sim, apagar tudo" })
  );
};

// The primary navigation's links, as label and destination.
const primaryLinks = async () =>
  within(await screen.findByRole("navigation", { name: "Navegação principal" }))
    .getAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("Configurações, the privacy page", () => {
  it("says in Portuguese what is stored, what each provider receives and how long data is kept", async () => {
    renderAt("/settings");

    const privacy = await screen.findByRole("region", { name: "Privacidade" });
    expect(
      within(privacy).getByRole("heading", { level: 2, name: "Privacidade" })
    ).toBeVisible();
    expect(privacy).toHaveAttribute("id", "privacidade");
    expect(
      within(privacy).getByText(
        "Sem cadastro e sem e-mail. Aqui está o que o Grifando guarda, o que envia para fora e como apagar tudo."
      )
    ).toBeVisible();
    expect(
      paragraphs(
        within(privacy).getByRole("region", { name: "O que guardamos" })
      )
    ).toStrictEqual([
      "Os textos que você escreve, as avaliações, seus padrões de erro, os exercícios e as respostas que você dá neles e nas entrevistas de treino. Tudo fica ligado a um id aleatório guardado em um cookie no seu navegador. Não pedimos nem guardamos nome, e-mail ou login.",
      "Para limitar o número de pedidos, também guardamos por 2 dias um hash do seu endereço IP, com a contagem dos seus pedidos recentes.",
    ]);
    expect(
      paragraphs(
        within(privacy).getByRole("region", {
          name: "O que enviamos a um provedor de IA",
        })
      )
    ).toStrictEqual([
      "Para dar feedback sobre sua escrita e criar exercícios, seu texto é enviado ao provedor de IA da chave que você salvou, usando a sua própria chave. Uma chave do OpenRouter envia o texto ao OpenRouter, que o encaminha aos modelos de IA que dão o feedback e criam os exercícios. Uma chave do Gemini ou da Anthropic envia ao Google ou à Anthropic só o que o Treino precisa para criar exercícios, explicar suas respostas e fazer perguntas de entrevista.",
      "O OpenRouter diz que só guarda o que você envia se você ativar essa opção, mas os provedores de modelo para os quais ele encaminha seu texto têm suas próprias políticas de registro e retenção.",
      "No plano gratuito do Gemini, o Google pode usar o que você envia para melhorar os produtos dele. Use uma chave paga ou a Anthropic para qualquer coisa sensível.",
    ]);
    expect(
      within(privacy).getByRole("region", { name: "O que nunca guardamos" })
    ).toHaveTextContent(
      "Sua chave de IA. Ela fica só neste navegador, vai junto de cada pedido ao seu provedor e não é salva nem registrada do nosso lado."
    );
    expect(
      within(privacy).getByRole("region", { name: "Métricas de uso" })
    ).toHaveTextContent("Não coletamos métricas de uso nem telemetria.");
    const retention = within(privacy).getByRole("region", {
      name: "Por quanto tempo guardamos",
    });
    expect(retention).toHaveTextContent(
      "Os dados são apagados automaticamente após 90 dias sem atividade. Você pode apagar tudo agora:"
    );
    expect(
      within(retention).getByRole("button", { name: "Apagar meus dados" })
    ).toBeEnabled();
  });

  // CONTEXT.md: an Attempt is a "resposta", never a "tentativa", and the Academy is the "Treino";
  // Vocabulary Items left the product (docs/adr/0046), so the page no longer says it keeps them.
  it("uses the interface's words and names nothing the product no longer keeps", async () => {
    renderAt("/settings");

    const privacy = await screen.findByRole("region", { name: "Privacidade" });
    const portuguese = ["O que guardamos", "O que enviamos a um provedor de IA"]
      .map((name) => within(privacy).getByRole("region", { name }).textContent)
      .join(" ");
    expect(portuguese).not.toMatch(/tentativa|vocabulário|Academy/u);
  });

  // HR-08: a reader of the English version finds it without reading Portuguese.
  it("keeps its English version one click away, labeled and marked as English", async () => {
    renderAt("/settings");

    const privacy = await screen.findByRole("region", { name: "Privacidade" });
    expect(within(privacy).getByText("(English version)")).toHaveAttribute(
      "lang",
      "en"
    );
    await userEvent.click(within(privacy).getByText("Versão em inglês"));

    const english = within(privacy).getByRole("region", { name: "Privacy" });
    expect(english).toHaveAttribute("lang", "en");
    expect(
      within(english).getByText(
        "No sign-up, no email. Here is what Grifando keeps, what it sends out, and how to wipe it."
      )
    ).toBeVisible();
    expect(
      paragraphs(within(english).getByRole("region", { name: "What we store" }))
    ).toStrictEqual([
      "The texts you write, their Evaluations, your Mistake Patterns, exercises and attempts, and your interview practice answers. They are kept under a random id held in a cookie in your browser. We do not ask for or store your name, email or any login.",
      "To limit requests, we also keep a hash of your IP address, with counts of your recent requests, for 2 days.",
    ]);
    expect(
      paragraphs(
        within(english).getByRole("region", {
          name: "What we send to an AI provider",
        })
      )
    ).toStrictEqual([
      "To give feedback on your writing and make exercises, your text is sent to the AI provider of the key you saved, using your own key. An OpenRouter key sends it to OpenRouter, which routes it to the AI models that give the feedback and write the exercises. A Gemini or Anthropic key sends to Google or Anthropic only what the Academy needs to write exercises, explain your answers and ask interview questions.",
      "OpenRouter says it keeps what you send only if you opt in, but the model providers it routes your text to have their own logging and retention policies.",
      "On Gemini’s free tier, Google may use what you send to improve its products. Use a paid key or Anthropic for anything sensitive.",
    ]);
    expect(
      within(english).getByRole("region", { name: "What we never store" })
    ).toHaveTextContent(
      "Your AI key. It stays in this browser, travels with each request to your provider, and is not saved or logged on our side."
    );
    expect(
      within(english).getByRole("region", { name: "Analytics" })
    ).toHaveTextContent("We collect no analytics or telemetry.");
    const retention = within(english).getByRole("region", {
      name: "How long we keep it",
    });
    expect(retention).toHaveTextContent(
      "Data is deleted automatically after 90 days without activity. To delete it now, use the “Apagar meus dados” button above."
    );
    expect(within(retention).queryByRole("button")).not.toBeInTheDocument();
  });

  it("deletes everything once confirmed, then clears the key and reloads at the start", async () => {
    saveAIKey({ apiKey: "sk-or-v1-test", provider: "openrouter" });
    const client = createInMemoryAcademyClient({ deletions: [null] });
    renderAt("/settings", { academyClient: client });
    await userEvent.click(
      await screen.findByRole("button", { name: "Apagar meus dados" })
    );

    expect(screen.getByText(WARNING)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Apagar meus dados" })
    ).not.toBeInTheDocument();
    expect(client.deletionRequests).toStrictEqual([]);

    const reloads = recordReloads();
    await userEvent.click(
      screen.getByRole("button", { name: "Sim, apagar tudo" })
    );

    await waitFor(() => {
      expect(reloads).toHaveBeenCalledWith("/");
    });
    expect(reloads).toHaveBeenCalledTimes(1);
    expect(client.deletionRequests).toStrictEqual([
      { apiKey: "sk-or-v1-test", provider: "openrouter" },
    ]);
    expect(getStoredAIKey()).toBeNull();
  });

  it("holds both buttons while the deletion runs", async () => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    const client = createInMemoryAcademyClient({ deletions: [promise] });
    renderAt("/settings", { academyClient: client });
    const reloads = recordReloads();
    await confirmDeletion();

    expect(
      await screen.findByRole("button", { name: "Apagando…" })
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    expect(reloads).not.toHaveBeenCalled();

    resolve(undefined);

    await waitFor(() => {
      expect(reloads).toHaveBeenCalledWith("/");
    });
  });

  it("keeps the key and says so in Portuguese when the deletion is rate limited", async () => {
    saveAIKey({ apiKey: "sk-or-v1-test", provider: "openrouter" });
    const client = createInMemoryAcademyClient({
      deletions: [
        new AcademyRequestError(429, {
          error: "You're going a bit fast. Wait a moment and try again.",
        }),
      ],
    });
    renderAt("/settings", { academyClient: client });
    const reloads = recordReloads();
    await confirmDeletion();

    expect(await screen.findByRole("alert")).toHaveTextContent(RATE_LIMITED);
    expect(
      screen.getByRole("button", { name: "Sim, apagar tudo" })
    ).toBeEnabled();
    expect(screen.getByText(WARNING)).toBeVisible();
    expect(getStoredAIKey()).toStrictEqual({
      apiKey: "sk-or-v1-test",
      provider: "openrouter",
    });
    expect(reloads).not.toHaveBeenCalled();
  });

  it("shows its own message for any other failure, and cancels back to the button", async () => {
    const client = createInMemoryAcademyClient({
      deletions: [
        new AcademyRequestError(500, {
          code: "INTERNAL_ERROR",
          error: "Internal error",
        }),
        new TypeError("Failed to fetch"),
      ],
    });
    renderAt("/settings", { academyClient: client });
    const reloads = recordReloads();
    await confirmDeletion();

    expect(await screen.findByRole("alert")).toHaveTextContent(FAILURE);

    await userEvent.click(
      screen.getByRole("button", { name: "Sim, apagar tudo" })
    );

    await waitFor(() => {
      expect(client.deletionRequests).toHaveLength(2);
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(FAILURE);
    expect(reloads).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(
      screen.getByRole("button", { name: "Apagar meus dados" })
    ).toBeEnabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText(WARNING)).not.toBeInTheDocument();
  });

  it("brings the old privacy page to Configurações, at its privacy page", async () => {
    const router = renderAt("/privacy");

    expect(
      await screen.findByRole("region", { name: "Privacidade" })
    ).toBeVisible();
    expect(router.state.location.pathname).toBe("/settings");
    expect(router.state.location.hash).toBe("privacidade");
  });

  // The local server refuses DELETE /api/me (#216), so no local page offers it.
  it("brings the local profile's old privacy page to its own Configurações", async () => {
    const router = renderAt("/privacy", { deployProfile: "local" });

    expect(
      await screen.findByRole("heading", { level: 1, name: "Modelos de IA" })
    ).toBeVisible();
    expect(router.state.location.pathname).toBe("/settings");
    expect(
      screen.queryByRole("button", { name: "Apagar meus dados" })
    ).not.toBeInTheDocument();
  });
});

describe("Primary navigation per Deploy Profile", () => {
  it("links Configurações alone after the product's links in the hosted profile", async () => {
    renderAt("/settings");

    expect(await primaryLinks()).toStrictEqual([
      ["Escrever", "/"],
      ["Histórico", "/evaluations"],
      ["Progresso", "/progress"],
      ["Treino", "/academy"],
      ["Configurações", "/settings"],
    ]);
  });

  // Only the local profile captures prompts (docs/adr/0056): Coletados follows Escrever there.
  it("links Coletados after Escrever in the local profile", async () => {
    renderAt("/settings", { deployProfile: "local" });

    expect(await primaryLinks()).toStrictEqual([
      ["Escrever", "/"],
      ["Coletados", "/captured"],
      ["Histórico", "/evaluations"],
      ["Progresso", "/progress"],
      ["Treino", "/academy"],
      ["Configurações", "/settings"],
    ]);
  });

  // The header's last control, a music player, left the product (docs/adr/0046): the header holds
  // the product's name and its links, and nothing a visitor presses.
  it("puts no button in the header", async () => {
    renderAt("/settings");

    const navigation = await screen.findByRole("navigation", {
      name: "Navegação principal",
    });
    expect(
      navigation.closest("header")?.querySelectorAll("button")
    ).toHaveLength(0);
  });
});
