// Coletados, the local profile's Captured Prompts (docs/adr/0056, docs/adr/0057, #450): the
// prompts the Learner types into a coding agent, which the agent's hook sends as they are
// typed. A page of the notebook in Caderno grifado (docs/adr/0054, decision 2.3), in
// Portuguese (docs/adr/0048). No model reads a prompt until the Learner presses Avaliar, which
// submits it through the Writing Desk's endpoint as a work Writing Sample of Text Kind prompt,
// takes it off the list and opens its Evaluation. The hosted profile captures nothing, so this
// page leads it to the Writing Desk.
import type {
  CaptureAgent,
  CapturedPrompt,
  CapturedPrompts,
  PromptLanguage,
} from "@grifando/contract";
import {
  Link,
  createFileRoute,
  getRouteApi,
  redirect,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import { useId, useState } from "react";

import {
  SECONDARY_BUTTON,
  SUBMIT_BUTTON,
} from "../components/notebook/buttons";
import { Page } from "../components/notebook/spread";
import { EvaluationRequestError } from "../features/evaluations/evaluation-client";
import { describeEvaluationFailure } from "../features/evaluations/evaluation-failure";

const routeApi = getRouteApi("/captured");

const AGENT_WORDS: Readonly<Record<CaptureAgent, string>> = {
  antigravity: "Antigravity",
  "claude-code": "Claude Code",
  codex: "Codex",
};

const dayFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

const countFormatter = new Intl.NumberFormat("pt-BR");

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
// From this many whole days, a waiting prompt says how long it has waited: none expires
// (docs/adr/0059).
const LONG_WAIT_DAYS = 14;

// How long a prompt has waited, when that is long, or nothing.
const waitMark = (writtenAt: string, now: number) => {
  const days = Math.floor((now - Date.parse(writtenAt)) / DAY_MILLISECONDS);
  return days >= LONG_WAIT_DAYS
    ? ` · esperando há ${countFormatter.format(days)} dias`
    : "";
};

const NO_ENGLISH = "Não há inglês para avaliar neste prompt.";
const SET_ASIDE_FAILED =
  "Não deu para deixar este prompt de lado agora. Tente de novo.";

// The language a prompt is written in, for screen readers: English for a mixed prompt, whose
// English is what an Evaluation reads; none when the count of function words told none.
const langOf = (language: PromptLanguage) => {
  if (language === "en" || language === "mixed") {
    return "en";
  }
  return language === "pt" ? "pt-BR" : undefined;
};

const isEnglishLike = ({ language }: CapturedPrompt) =>
  language === "en" || language === "mixed";

interface Busy {
  readonly id: string;
  readonly kind: "evaluating" | "setting-aside";
}

interface ItemActions {
  readonly busy: Busy | undefined;
  readonly canEvaluate: boolean;
  readonly failures: ReadonlyMap<string, string>;
  readonly onEvaluate: (prompt: CapturedPrompt) => void;
  readonly onSetAside: (prompt: CapturedPrompt) => void;
}

const PromptItem = ({
  actions,
  now,
  prompt,
}: {
  readonly actions: ItemActions;
  /** When the list was loaded, in milliseconds. */
  readonly now: number;
  readonly prompt: CapturedPrompt;
}) => {
  const failure = actions.failures.get(prompt.id);
  const evaluating =
    actions.busy?.id === prompt.id && actions.busy.kind === "evaluating";

  return (
    <li className="border-rule border-b py-4">
      <blockquote
        className="prose-serif text-ink m-0 text-[16.5px] break-words whitespace-pre-wrap"
        data-testid="prompt-text"
        lang={langOf(prompt.language)}
      >
        {prompt.text}
      </blockquote>
      <p className="text-ink-3 mt-1 mb-0 text-[13px]">
        {AGENT_WORDS[prompt.agent]} ·{" "}
        {dayFormatter.format(new Date(prompt.writtenAt))}
        {prompt.language === "mixed" ? " · misturado" : ""}
        {waitMark(prompt.writtenAt, now)}
      </p>
      {failure === undefined ? null : (
        <p className="text-pen mt-2 mb-0 text-sm font-semibold" role="alert">
          {failure}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          className={SUBMIT_BUTTON}
          disabled={!actions.canEvaluate || actions.busy !== undefined}
          onClick={() => {
            actions.onEvaluate(prompt);
          }}
          type="button"
        >
          {evaluating ? "Avaliando…" : "Avaliar"}
        </button>
        <button
          className={SECONDARY_BUTTON}
          disabled={actions.busy !== undefined}
          onClick={() => {
            actions.onSetAside(prompt);
          }}
          type="button"
        >
          Deixar de lado
        </button>
      </div>
    </li>
  );
};

const PromptList = ({
  actions,
  now,
  prompts,
}: {
  readonly actions: ItemActions;
  readonly now: number;
  readonly prompts: readonly CapturedPrompt[];
}) => (
  <ol className="m-0 list-none p-0">
    {prompts.map((prompt) => (
      <PromptItem actions={actions} key={prompt.id} now={now} prompt={prompt} />
    ))}
  </ol>
);

// Before the first prompt arrives: how to hand the agents' prompts to Grifando (#459).
const NothingCaptured = () => {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="mt-6 max-w-[62ch]">
      <h2 className="text-heading-sm text-ink m-0" id={headingId}>
        Nenhum prompt coletado ainda
      </h2>
      <p className="text-ink-2 mt-2 text-sm">
        Instale o hook nos seus agentes. Na pasta do Grifando, depois de{" "}
        <code>pnpm build</code>:
      </p>
      <p className="text-ink-2 mt-2 text-sm">
        <code>node apps/server/dist/grifando.mjs hook install claude-code</code>
      </p>
      <p className="text-ink-2 mt-2 text-sm">
        Para o Codex, troque claude-code por codex.
      </p>
      <p className="text-ink-2 mt-4 text-sm">
        Para o Grifando ligar sozinho quando você entra no computador, sem
        Docker:
      </p>
      <p className="text-ink-2 mt-2 text-sm">
        <code>node apps/server/dist/grifando.mjs service install</code>
      </p>
    </section>
  );
};

const CapturedPage = () => {
  const { captured, judgeConfigured, loadedAt } = routeApi.useLoaderData();
  const { evaluationClient } = routeApi.useRouteContext();
  const navigate = useNavigate();
  const router = useRouter();
  const englishId = useId();
  const suggestedId = useId();
  const [busy, setBusy] = useState<Busy>();
  const [failures, setFailures] = useState<ReadonlyMap<string, string>>(
    new Map()
  );

  const fail = (id: string, message: string) => {
    setFailures((current) => new Map(current).set(id, message));
    setBusy(undefined);
  };

  const evaluate = async (prompt: CapturedPrompt) => {
    setBusy({ id: prompt.id, kind: "evaluating" });
    try {
      const result = await evaluationClient.evaluateWriting(
        prompt.text,
        "prompt"
      );
      if (result.kind === "no-english") {
        fail(prompt.id, NO_ENGLISH);
        return;
      }
      // The Evaluation is stored: it opens even when the prompt stays on the list, so that no
      // retry pays the Judge for it again (#456).
      await Promise.allSettled([
        evaluationClient.removeCapturedPrompt(prompt.id),
      ]);
      await navigate({
        params: { evaluationId: result.evaluation.id },
        to: "/evaluations/$evaluationId",
      });
    } catch (error) {
      fail(prompt.id, describeEvaluationFailure(error));
    }
  };

  const setAside = async (prompt: CapturedPrompt) => {
    setBusy({ id: prompt.id, kind: "setting-aside" });
    try {
      await evaluationClient
        .removeCapturedPrompt(prompt.id)
        .catch((error: unknown) => {
          // Gone already, from another tab or an older list: the list only needs refreshing.
          if (
            !(error instanceof EvaluationRequestError && error.status === 404)
          ) {
            throw error;
          }
        });
      await router.invalidate();
      setBusy(undefined);
    } catch {
      fail(prompt.id, SET_ASIDE_FAILED);
    }
  };

  const actions: ItemActions = {
    busy,
    canEvaluate: judgeConfigured,
    failures,
    onEvaluate: (prompt) => {
      void evaluate(prompt);
    },
    onSetAside: (prompt) => {
      void setAside(prompt);
    },
  };
  // A Suggested Prompt shows under Vale avaliar alone (docs/adr/0059).
  const suggestedIds = new Set(captured.suggested.map(({ id }) => id));
  const listed = captured.prompts.filter(({ id }) => !suggestedIds.has(id));
  const english = listed.filter(isEnglishLike);
  const others = listed.filter((prompt) => !isEnglishLike(prompt));
  const englishCount = captured.counts.en + captured.counts.mixed;
  const othersCount = captured.counts.pt + captured.counts.unknown;
  const nothingCaptured = englishCount + othersCount === 0;

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-8">
      <Page side="left">
        <p className="eyebrow">Coleta automática</p>
        <h1 className="text-heading text-ink mt-1">Coletados</h1>
        <p className="text-ink-3 mt-1 max-w-[70ch] text-sm">
          Os prompts que você digita nos seus agentes de código chegam aqui pelo
          hook do Grifando, na hora em que você os envia. Nenhum vai para um
          modelo até você pedir: Avaliar envia o prompt como um texto do tipo
          Prompt.
        </p>
        {judgeConfigured ? null : (
          <div
            className="border-pen bg-paper text-ink mt-4 max-w-[62ch] rounded-r-md border-l-[3px] px-4 py-3 text-sm"
            role="alert"
          >
            <p className="m-0 font-semibold">Falta configurar o provedor.</p>
            <Link
              className="text-ink hover:text-pen font-medium underline underline-offset-4"
              to="/settings"
            >
              Abrir Configurações
            </Link>
          </div>
        )}
        {captured.suggested.length === 0 ? null : (
          <section aria-labelledby={suggestedId} className="mt-6">
            <h2 className="eyebrow m-0" id={suggestedId}>
              Vale avaliar
            </h2>
            <p className="text-ink-3 mt-1 mb-0 text-[13px]">
              Os prompts em inglês com mais palavras fora dos trechos de código.
            </p>
            <PromptList
              actions={actions}
              now={loadedAt}
              prompts={captured.suggested}
            />
          </section>
        )}
        {nothingCaptured ? (
          <NothingCaptured />
        ) : (
          <section aria-labelledby={englishId} className="mt-6">
            <h2 className="eyebrow m-0" id={englishId}>
              Em inglês
            </h2>
            <p className="text-ink-3 mt-1 mb-0 text-[13px]">
              {englishCount === 0
                ? "Nenhum prompt em inglês esperando."
                : `${countFormatter.format(englishCount)} esperando${
                    englishCount > english.length + captured.suggested.length
                      ? "; aqui estão os mais recentes."
                      : ""
                  }`}
            </p>
            <PromptList actions={actions} now={loadedAt} prompts={english} />
          </section>
        )}
        {othersCount === 0 ? null : (
          <details className="border-rule mt-6 border-t pt-4">
            <summary className="text-ink-2 hover:text-ink cursor-pointer text-sm font-semibold">
              {captured.counts.pt === 0
                ? `Sem idioma claro (${countFormatter.format(captured.counts.unknown)})`
                : `Em português (${countFormatter.format(captured.counts.pt)}) ou sem idioma claro (${countFormatter.format(captured.counts.unknown)})`}
            </summary>
            {othersCount > others.length ? (
              <p className="text-ink-3 mt-2 mb-0 text-[13px]">
                Aqui estão os mais recentes.
              </p>
            ) : null}
            <PromptList actions={actions} now={loadedAt} prompts={others} />
          </details>
        )}
      </Page>
    </main>
  );
};

export const Route = createFileRoute("/captured")({
  beforeLoad: ({ context }) => {
    if (context.deployProfile === "hosted") {
      throw redirect({ replace: true, to: "/" });
    }
  },
  component: CapturedPage,
  loader: async ({
    context,
  }): Promise<{
    readonly captured: CapturedPrompts;
    readonly judgeConfigured: boolean;
    /** When the list was loaded, in milliseconds, for how long each prompt has waited. */
    readonly loadedAt: number;
  }> => {
    const [captured, setup] = await Promise.all([
      context.evaluationClient.listCapturedPrompts(),
      context.evaluationClient.getSetupStatus(),
    ]);
    return {
      captured,
      judgeConfigured: setup.configured,
      loadedAt: Date.now(),
    };
  },
});
