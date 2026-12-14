// The form that keeps the visitor's AI key in this browser and tests it, in Caderno grifado and in
// Portuguese (docs/adr/0048, docs/adr/0054, #407). Ported from Grifando
// src/components/settings/AIKeyForm.tsx (74dbb9f), with its fix 2a86084: a browser that blocks
// storage gets its own message. The SPA renders nothing on a server, so the form reads the stored
// key when it mounts; the key test goes through the Academy client, which sends the stored key in
// the hosted profile (docs/adr/0034). OpenRouter comes first, since only its key runs the Judge
// (docs/adr/0035); the provider chosen is circled in pen, as every choice is.
import { TRAINER_KEY_PROVIDERS } from "@grifando/contract";
import type { TrainerKeyProvider } from "@grifando/contract";
import { useRouteContext } from "@tanstack/react-router";
import { useState } from "react";
import type { FormEvent } from "react";

import {
  SECONDARY_BUTTON,
  SUBMIT_BUTTON,
} from "../../components/notebook/buttons";
import { PenChoice } from "../../components/notebook/pen-choice";
import type { AcademyClient } from "../academy/academy-client";
import { academyFailureMessage } from "../academy/academy-failure";
import { clearAIKey, getStoredAIKey, saveAIKey } from "./ai-key-store";
import type { AICredentials } from "./ai-key-store";

// Each provider's name, what its key runs, and the line that names a saved key of it.
const PROVIDER_COPY: Record<
  TrainerKeyProvider,
  { readonly label: string; readonly note: string; readonly saved: string }
> = {
  anthropic: {
    label: "Anthropic",
    note: "Roda só o Treino.",
    saved: "Uma chave da Anthropic está salva neste navegador.",
  },
  gemini: {
    label: "Gemini",
    note: "Chave grátis: roda só o Treino.",
    saved: "Uma chave do Gemini está salva neste navegador.",
  },
  openrouter: {
    label: "OpenRouter",
    note: "Recomendada: roda a avaliação e o Treino.",
    saved: "Uma chave do OpenRouter está salva neste navegador.",
  },
};

const PROVIDER_OPTIONS = TRAINER_KEY_PROVIDERS.map((provider) => ({
  label: PROVIDER_COPY[provider].label,
  value: provider,
}));

type Status =
  | { readonly kind: "idle" }
  | { readonly kind: "testing" }
  | { readonly kind: "works" }
  | { readonly kind: "error"; readonly message: string }
  | { readonly kind: "removed" };

const TEST_FAILURE =
  "Não deu para testar a chave agora. Ela está salva: tente de novo em um minuto.";
const STATUS_MESSAGES = {
  busy: "O provedor está ocupado e não deu para testar a chave. Ela está salva: tente de novo em um minuto.",
  invalid:
    "Essa chave não funciona. Confira se copiou a chave inteira e escolheu o provedor certo.",
} as const;
const BLOCKED_STORAGE =
  "Este navegador bloqueou salvar a chave (modo privado ou armazenamento desligado). Permita o armazenamento do site e tente de novo.";

// What the provider says of the stored key, as the form's next status. A failed test says what a
// rate limit, an expired session or a key problem asks, and the form's own message otherwise.
const testedStatus = async (client: AcademyClient): Promise<Status> => {
  try {
    const status = await client.testAIKey();
    return status === "works"
      ? { kind: "works" }
      : { kind: "error", message: STATUS_MESSAGES[status] };
  } catch (error) {
    return {
      kind: "error",
      message: academyFailureMessage(error, TEST_FAILURE),
    };
  }
};

const StatusLine = ({ status }: { readonly status: Status }) => {
  switch (status.kind) {
    case "testing": {
      return <p className="text-ink-3">Testando sua chave…</p>;
    }
    case "works": {
      return (
        <p className="text-pen-green font-semibold">
          Sua chave funciona. Tudo pronto.
        </p>
      );
    }
    case "removed": {
      return <p className="text-ink-3">Chave removida deste navegador.</p>;
    }
    case "error": {
      return (
        <p className="text-pen font-semibold" role="alert">
          {status.message}
        </p>
      );
    }
    default: {
      return null;
    }
  }
};

export const AIKeyForm = () => {
  const { academyClient } = useRouteContext({ from: "/settings" });
  const [saved, setSaved] = useState<AICredentials | null>(() =>
    getStoredAIKey()
  );
  const [chosenProvider, setChosenProvider] = useState<TrainerKeyProvider>();
  const provider = chosenProvider ?? saved?.provider ?? "openrouter";
  const [apiKey, setApiKey] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (apiKey.trim() !== "") {
      const credentials = { apiKey: apiKey.trim(), provider };
      if (!saveAIKey(credentials)) {
        setStatus({ kind: "error", message: BLOCKED_STORAGE });
        return;
      }
      setSaved(credentials);
      setApiKey("");
    }
    setStatus({ kind: "testing" });
    setStatus(await testedStatus(academyClient));
  };

  const handleRemove = () => {
    clearAIKey();
    setSaved(null);
    setApiKey("");
    setStatus({ kind: "removed" });
  };

  const testing = status.kind === "testing";
  const canSave = !testing && (apiKey.trim().length > 0 || saved !== null);

  return (
    <form
      className="mt-6 space-y-5"
      onSubmit={(event) => {
        void handleSave(event);
      }}
    >
      <div>
        <p aria-hidden="true" className="eyebrow">
          Provedor
        </p>
        <PenChoice
          className="mt-1 -ml-3 disabled:opacity-55"
          disabled={testing}
          label="Provedor"
          name="ai-provider"
          onChange={setChosenProvider}
          options={PROVIDER_OPTIONS}
          value={provider}
        />
        <p className="text-ink-3 mt-1 text-sm">
          {PROVIDER_COPY[provider].note}
        </p>
      </div>

      <div>
        <label className="eyebrow block" htmlFor="ai-key">
          Chave de IA
        </label>
        <input
          autoComplete="off"
          className="border-rule bg-paper text-ink placeholder:text-ink-3 focus-visible:outline-pen-blue mt-2 w-full max-w-[34rem] rounded-md border px-3 py-2 font-mono text-sm focus-visible:outline-2 disabled:opacity-55"
          disabled={testing}
          id="ai-key"
          maxLength={256}
          onChange={(event) => {
            setApiKey(event.target.value);
          }}
          placeholder={
            saved === null
              ? "Cole sua chave aqui"
              : "Cole uma chave nova para trocar a salva"
          }
          spellCheck={false}
          type="password"
          value={apiKey}
        />
        {saved === null ? null : (
          <p className="text-ink-2 mt-2 text-sm">
            {PROVIDER_COPY[saved.provider].saved}
          </p>
        )}
      </div>

      <div aria-live="polite" className="text-sm empty:hidden">
        <StatusLine status={status} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button className={SUBMIT_BUTTON} disabled={!canSave} type="submit">
          {testing ? "Testando…" : "Salvar e testar"}
        </button>
        <button
          className={SECONDARY_BUTTON}
          disabled={testing || saved === null}
          onClick={handleRemove}
          type="button"
        >
          Remover
        </button>
      </div>
    </form>
  );
};
