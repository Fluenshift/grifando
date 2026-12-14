// Deletes everything the hosted profile stores for the Learner, in Portuguese (docs/adr/0048,
// #407). Ported from Grifando src/components/privacy/DeleteMyDataButton.tsx (74dbb9f): it asks
// once more, deletes through `DELETE /api/me`, then removes the browser's AI key and loads the
// start page again, because the session cookie is gone and only a page load mints a new one
// (docs/adr/0032, docs/adr/0036).
import { useRouteContext } from "@tanstack/react-router";
import { useState } from "react";

import { SECONDARY_BUTTON } from "../../components/notebook/buttons";
import type { AcademyClient } from "../academy/academy-client";
import { academyFailureMessage } from "../academy/academy-failure";
import { clearAIKey } from "../settings/ai-key-store";

const FAILURE =
  "Não deu para apagar seus dados agora. Tente de novo em um minuto.";

// The red pen's button, for the one action that cannot be undone.
const DELETE_BUTTON =
  "bg-pen text-paper hover:bg-ink focus-visible:outline-pen-blue inline-flex cursor-pointer items-center rounded px-5 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-55";

type Step = "idle" | "confirm" | "deleting";

// The message to show for a failed deletion, or null once the data is gone: what a rate limit or
// an expired session asks, or the page's own message.
const deleteEverything = async (
  academyClient: AcademyClient
): Promise<string | null> => {
  try {
    await academyClient.deleteLearner();
    return null;
  } catch (error) {
    return academyFailureMessage(error, FAILURE);
  }
};

export const DeleteMyDataButton = () => {
  const { academyClient } = useRouteContext({ from: "__root__" });
  const [step, setStep] = useState<Step>("idle");
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    setStep("deleting");
    setError(null);
    const failure = await deleteEverything(academyClient);
    if (failure !== null) {
      setError(failure);
      setStep("confirm");
      return;
    }
    clearAIKey();
    // A full page load on purpose: the session cookie is gone, and the next page load mints a
    // new one.
    window.location.assign("/");
  };

  return (
    <div className="mt-3 space-y-3">
      {step === "idle" ? (
        <button
          className={DELETE_BUTTON}
          onClick={() => {
            setStep("confirm");
          }}
          type="button"
        >
          Apagar meus dados
        </button>
      ) : (
        <div className="border-pen space-y-3 border-l-[3px] pl-4">
          <p className="text-ink font-semibold">
            Isso apaga para sempre tudo o que guardamos de você e tira sua chave
            de IA deste navegador. Não dá para desfazer.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              className={DELETE_BUTTON}
              disabled={step === "deleting"}
              onClick={() => {
                void handleDelete();
              }}
              type="button"
            >
              {step === "deleting" ? "Apagando…" : "Sim, apagar tudo"}
            </button>
            <button
              className={SECONDARY_BUTTON}
              disabled={step === "deleting"}
              onClick={() => {
                setStep("idle");
                setError(null);
              }}
              type="button"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
      {error === null ? null : (
        <p className="text-pen font-semibold" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};
