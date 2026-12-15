// Configurações in the hosted profile, its left page: the visitor's AI key, kept in this browser
// and tested through the Academy client (docs/adr/0034), OpenRouter first, since only its key runs
// the Judge (docs/adr/0035). One settings area replaces the key settings, the privacy page and
// Setup & privacy (docs/adr/0046, decision 3.1, #407), in Caderno grifado and in Portuguese
// (docs/adr/0048, docs/adr/0054).
import type { DeployProfile, KeyTestStatus } from "@grifando/contract";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AcademyRequestError } from "../features/academy/academy-client";
import { createInMemoryAcademyClient } from "../features/academy/in-memory-academy-client";
import type { InMemoryAcademyClient } from "../features/academy/in-memory-academy-client";
import { createInMemoryEvaluationClient } from "../features/evaluations/in-memory-evaluation-client";
import { getStoredAIKey, saveAIKey } from "../features/settings/ai-key-store";
import { createAppRouter } from "../router";

const WORKS = "Sua chave funciona. Tudo pronto.";
const NEW_KEY = "Cole sua chave aqui";
const REPLACING_KEY = "Cole uma chave nova para trocar a salva";

const renderSettings = (
  academyClient: InMemoryAcademyClient = createInMemoryAcademyClient(),
  deployProfile: DeployProfile = "hosted"
) => {
  render(
    <RouterProvider
      router={createAppRouter({
        academyClient,
        deployProfile,
        evaluationClient: createInMemoryEvaluationClient({
          setupStatus: {
            configured: true,
            dataLocation: "/data/pglite",
            model: "openai/gpt-5.6-terra",
            provider: "OpenRouter",
            rubricVersion: "1",
          },
        }),
        history: createMemoryHistory({ initialEntries: ["/settings"] }),
      })}
    />
  );
  return academyClient;
};

const listItems = (container: HTMLElement) =>
  within(container)
    .getAllByRole("listitem")
    .map((item) => item.textContent);

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("Configurações, the AI key", () => {
  it("explains in Portuguese where the key lives and how to get each provider's key", async () => {
    renderSettings();

    const keyPage = await screen.findByRole("region", {
      name: "Sua chave de IA",
    });
    expect(
      within(keyPage).getByRole("heading", {
        level: 1,
        name: "Sua chave de IA",
      })
    ).toBeVisible();
    expect(keyPage).toHaveTextContent("Configurações");
    expect(
      within(keyPage).getByText(
        "A avaliação dos seus textos e o Treino rodam em modelos de IA, com a sua própria chave. Uma chave do OpenRouter roda tudo; uma chave do Gemini ou da Anthropic roda só o Treino: exercícios, explicações e perguntas de entrevista."
      )
    ).toBeVisible();
    expect(
      screen.getByRole("region", { name: "Onde sua chave fica" })
    ).toHaveTextContent(
      "Sua chave fica só neste navegador. Ela vai junto de cada pedido de IA, segue direto para o seu provedor e nunca é guardada nem registrada do nosso lado. Remova quando quiser."
    );
    expect(
      screen.getByRole("region", { name: "Antes de usar uma chave grátis" })
    ).toHaveTextContent(
      "No plano gratuito do Gemini, o Google pode usar o que você envia para melhorar os produtos dele. Use uma chave paga ou a Anthropic para qualquer coisa sensível."
    );

    const openRouter = screen.getByRole("region", {
      name: "Como pegar uma chave do OpenRouter",
    });
    expect(listItems(openRouter)).toStrictEqual([
      "Abra o OpenRouter e entre na sua conta.",
      "Adicione créditos: o OpenRouter cobra por pedido.",
      "Crie uma chave, cole aqui, escolha OpenRouter e clique em Salvar e testar.",
    ]);
    const openRouterKeys = within(openRouter).getByRole("link", {
      name: "OpenRouter",
    });
    expect(openRouterKeys).toHaveAttribute(
      "href",
      "https://openrouter.ai/settings/keys"
    );
    expect(openRouterKeys).toHaveAttribute("target", "_blank");
    expect(openRouterKeys).toHaveAttribute("rel", "noreferrer");

    const gemini = screen.getByRole("region", {
      name: "Como pegar uma chave grátis do Gemini",
    });
    expect(listItems(gemini)).toStrictEqual([
      "Abra o Google AI Studio e entre com sua conta Google.",
      "Clique em “Create API key”.",
      "Copie a chave, cole aqui, escolha Gemini e clique em Salvar e testar.",
    ]);
    expect(within(gemini).getByText("Create API key")).toHaveAttribute(
      "lang",
      "en"
    );
    const studio = within(gemini).getByRole("link", {
      name: "Google AI Studio",
    });
    expect(studio).toHaveAttribute(
      "href",
      "https://aistudio.google.com/apikey"
    );
    expect(studio).toHaveAttribute("target", "_blank");
    expect(studio).toHaveAttribute("rel", "noreferrer");

    const anthropic = screen.getByRole("link", { name: "Anthropic Console" });
    expect(anthropic).toHaveAttribute(
      "href",
      "https://console.anthropic.com/settings/keys"
    );
    expect(anthropic.parentElement).toHaveTextContent(
      "Usa a Anthropic? Crie uma chave no Anthropic Console."
    );
  });

  // One language, with no switcher (docs/adr/0048): the old page's English guides are gone.
  // The page's title is its one first-level heading, and each note sits one level below it.
  it("heads each note of the key page one level below the page's title", async () => {
    renderSettings();

    const keyPage = await screen.findByRole("region", {
      name: "Sua chave de IA",
    });
    expect(
      within(keyPage)
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent)
    ).toStrictEqual([
      "Onde sua chave fica",
      "Antes de usar uma chave grátis",
      "Como pegar uma chave do OpenRouter",
      "Como pegar uma chave grátis do Gemini",
    ]);
  });

  it("writes no English guide", async () => {
    renderSettings();
    await screen.findByRole("region", { name: "Sua chave de IA" });

    expect(
      screen.queryByRole("heading", { name: "Get an OpenRouter key" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Your AI key" })
    ).not.toBeInTheDocument();
  });

  it("saves a key for the provider circled, then tests it", async () => {
    const client = renderSettings(
      createInMemoryAcademyClient({ keyTests: ["works"] })
    );
    const save = await screen.findByRole("button", { name: "Salvar e testar" });
    expect(save).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remover" })).toBeDisabled();
    const providers = screen.getByRole("group", { name: "Provedor" });
    expect(
      within(providers)
        .getAllByRole("radio")
        .map((radio) => radio.getAttribute("value"))
    ).toStrictEqual(["openrouter", "gemini", "anthropic"]);
    expect(screen.getByRole("radio", { name: "OpenRouter" })).toBeChecked();
    expect(
      screen.getByText("Recomendada: roda a avaliação e o Treino.")
    ).toBeVisible();
    const key = screen.getByLabelText("Chave de IA");
    expect(key).toHaveAttribute("type", "password");
    expect(key).toHaveAttribute("maxlength", "256");
    expect(key).toHaveAttribute("placeholder", NEW_KEY);

    await userEvent.click(screen.getByRole("radio", { name: "Anthropic" }));
    expect(screen.getByText("Roda só o Treino.")).toBeVisible();
    await userEvent.type(key, "  sk-ant-test  ");
    await userEvent.click(save);

    expect(await screen.findByText(WORKS)).toBeVisible();
    expect(client.keyTestRequests).toStrictEqual([
      { apiKey: "sk-ant-test", provider: "anthropic" },
    ]);
    expect(getStoredAIKey()).toStrictEqual({
      apiKey: "sk-ant-test",
      provider: "anthropic",
    });
    expect(key).toHaveValue("");
    expect(key).toHaveAttribute("placeholder", REPLACING_KEY);
    expect(
      screen.getByText("Uma chave da Anthropic está salva neste navegador.")
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Remover" })).toBeEnabled();
  });

  it("names the free Gemini key when Gemini is circled", async () => {
    renderSettings();
    await userEvent.click(await screen.findByRole("radio", { name: "Gemini" }));

    expect(screen.getByText("Chave grátis: roda só o Treino.")).toBeVisible();
    expect(
      screen.queryByText("Recomendada: roda a avaliação e o Treino.")
    ).not.toBeInTheDocument();
  });

  it("tests a saved key again without a new one", async () => {
    saveAIKey({ apiKey: "AIza-saved", provider: "gemini" });
    const client = renderSettings(
      createInMemoryAcademyClient({ keyTests: ["works"] })
    );

    expect(
      await screen.findByText("Uma chave do Gemini está salva neste navegador.")
    ).toBeVisible();
    expect(screen.getByRole("radio", { name: "Gemini" })).toBeChecked();
    expect(screen.getByLabelText("Chave de IA")).toHaveAttribute(
      "placeholder",
      REPLACING_KEY
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Salvar e testar" })
    );

    expect(await screen.findByText(WORKS)).toBeVisible();
    expect(client.keyTestRequests).toStrictEqual([
      { apiKey: "AIza-saved", provider: "gemini" },
    ]);
  });

  it("saves an OpenRouter key, which runs every feature", async () => {
    const client = renderSettings(
      createInMemoryAcademyClient({ keyTests: ["works"] })
    );
    await userEvent.type(
      await screen.findByLabelText("Chave de IA"),
      "sk-or-v1-test"
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Salvar e testar" })
    );

    expect(await screen.findByText(WORKS)).toBeVisible();
    expect(client.keyTestRequests).toStrictEqual([
      { apiKey: "sk-or-v1-test", provider: "openrouter" },
    ]);
    expect(
      screen.getByText("Uma chave do OpenRouter está salva neste navegador.")
    ).toBeVisible();
  });

  it("holds the form while the key is tested", async () => {
    const { promise, resolve } = Promise.withResolvers<KeyTestStatus>();
    renderSettings(createInMemoryAcademyClient({ keyTests: [promise] }));
    await userEvent.type(
      await screen.findByLabelText("Chave de IA"),
      "AIza-test"
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Salvar e testar" })
    );

    expect(await screen.findByText("Testando sua chave…")).toBeVisible();
    expect(screen.getByRole("button", { name: "Testando…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remover" })).toBeDisabled();
    expect(screen.getByLabelText("Chave de IA")).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Gemini" })).toBeDisabled();

    resolve("works");

    expect(await screen.findByText(WORKS)).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Salvar e testar" })
    ).toBeEnabled();
  });

  it("says in Portuguese why each key test failed", async () => {
    saveAIKey({ apiKey: "AIza-saved", provider: "gemini" });
    renderSettings(
      createInMemoryAcademyClient({
        keyTests: [
          "invalid",
          "busy",
          new AcademyRequestError(429, {
            error: "You're going a bit fast. Wait a moment and try again.",
          }),
          new AcademyRequestError(401, {
            code: "SESSION_REQUIRED",
            error: "Session required",
          }),
          new AcademyRequestError(500, {
            code: "INTERNAL_ERROR",
            error: "Something went wrong",
          }),
        ],
      })
    );
    const save = await screen.findByRole("button", { name: "Salvar e testar" });

    await userEvent.click(save);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Essa chave não funciona. Confira se copiou a chave inteira e escolheu o provedor certo."
    );
    await userEvent.click(save);
    expect(
      await screen.findByText(
        "O provedor está ocupado e não deu para testar a chave. Ela está salva: tente de novo em um minuto."
      )
    ).toHaveRole("alert");
    await userEvent.click(save);
    expect(
      await screen.findByText(
        "Muitos pedidos em pouco tempo. Espere um pouco e tente de novo."
      )
    ).toHaveRole("alert");
    await userEvent.click(save);
    expect(
      await screen.findByText("Sua sessão expirou. Recarregue a página.")
    ).toHaveRole("alert");
    await userEvent.click(save);
    expect(
      await screen.findByText(
        "Não deu para testar a chave agora. Ela está salva: tente de novo em um minuto."
      )
    ).toHaveRole("alert");
  });

  it("keeps the typed key and skips the test when the browser blocks saving it", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException(
        "The quota has been exceeded.",
        "QuotaExceededError"
      );
    });
    const client = renderSettings(
      createInMemoryAcademyClient({ keyTests: ["works"] })
    );
    const key = await screen.findByLabelText("Chave de IA");
    await userEvent.type(key, "AIza-test");
    await userEvent.click(
      screen.getByRole("button", { name: "Salvar e testar" })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Este navegador bloqueou salvar a chave (modo privado ou armazenamento desligado). Permita o armazenamento do site e tente de novo."
    );
    expect(key).toHaveValue("AIza-test");
    expect(client.keyTestRequests).toStrictEqual([]);
    expect(getStoredAIKey()).toBeNull();
  });

  it("removes the key from this browser", async () => {
    saveAIKey({ apiKey: "AIza-saved", provider: "gemini" });
    renderSettings();
    await userEvent.click(
      await screen.findByRole("button", { name: "Remover" })
    );

    expect(
      await screen.findByText("Chave removida deste navegador.")
    ).toBeVisible();
    expect(getStoredAIKey()).toBeNull();
    expect(
      screen.queryByText("Uma chave do Gemini está salva neste navegador.")
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText("Chave de IA")).toHaveAttribute(
      "placeholder",
      NEW_KEY
    );
    expect(screen.getByRole("button", { name: "Remover" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Salvar e testar" })
    ).toBeDisabled();
  });

  // The local profile's keys live in the server's configuration (docs/adr/0034): its
  // Configurações shows the models instead, and keeps no key in the browser.
  it("asks for no key in the local profile", async () => {
    renderSettings(createInMemoryAcademyClient(), "local");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Modelos de IA" })
    ).toBeVisible();
    expect(screen.queryByLabelText("Chave de IA")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Sua chave de IA" })
    ).not.toBeInTheDocument();
  });
});
