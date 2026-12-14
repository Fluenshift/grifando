// Configurações' left page in the local profile: the models the server's keys run, as
// GET /api/setup reports them (FR-24, #273), in Portuguese (docs/adr/0048, #407). The keys live in
// the server's configuration, never in the browser (docs/adr/0034): the page names the variable to
// set when one is missing. Ported from PE apps/web/src/routes/setup.tsx (5e831bb).
import type { SetupStatus } from "@grifando/contract";
import { useId } from "react";
import type { ReactNode } from "react";

import { Page } from "../../components/notebook/spread";

const Model = ({
  children,
  ready,
  readyWord,
  title,
}: {
  readonly children: ReactNode;
  readonly ready: boolean;
  /** "Pronta" or "Pronto", as the title's gender asks. */
  readonly readyWord: string;
  readonly title: string;
}) => {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="border-rule mt-6 border-b pb-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-heading-sm text-ink m-0" id={headingId}>
          {title}
        </h2>
        <p
          className={
            ready
              ? "text-pen-green m-0 text-sm font-semibold"
              : "text-pen m-0 text-sm font-semibold"
          }
        >
          {ready ? readyWord : "Falta configurar"}
        </p>
      </div>
      <div className="text-ink-2 mt-2 space-y-2 text-sm">{children}</div>
    </section>
  );
};

const Restart = ({ children }: { readonly children: ReactNode }) => (
  <p className="text-ink-3 text-[13px] leading-5">
    Defina {children} no ambiente do servidor e reinicie.
  </p>
);

export const ServerModels = ({ setup }: { readonly setup: SetupStatus }) => {
  const headingId = useId();
  const { trainer } = setup;

  return (
    <Page aria-labelledby={headingId} className="min-w-0" side="left">
      <p className="eyebrow">Configurações</p>
      <h1 className="text-heading text-ink mt-1" id={headingId}>
        Modelos de IA
      </h1>
      <p className="text-ink-3 mt-1 max-w-[60ch] text-sm">
        Nesta instalação local, as chaves de IA ficam na configuração do
        servidor.
      </p>

      <Model readyWord="Pronta" ready={setup.configured} title="Avaliação">
        <p>
          {setup.provider} · {setup.model}
        </p>
        {setup.configured ? null : (
          <Restart>
            <code>OPENROUTER_API_KEY</code>
          </Restart>
        )}
      </Model>

      {trainer === undefined ? null : (
        <Model readyWord="Pronto" ready={trainer.configured} title="Treino">
          {trainer.configured ? (
            <>
              <p>
                {trainer.provider} · {trainer.model}
              </p>
              {trainer.provider === "OpenRouter" &&
              setup.provider === "OpenRouter" ? (
                <p className="text-ink-3 text-[13px]">
                  Usa a mesma chave do OpenRouter da Avaliação.
                </p>
              ) : null}
            </>
          ) : (
            <Restart>
              <code>ANTHROPIC_API_KEY</code>, <code>OPENROUTER_API_KEY</code> ou{" "}
              <code>GEMINI_API_KEY</code> com <code>AI_PROVIDER=gemini</code>
            </Restart>
          )}
        </Model>
      )}
    </Page>
  );
};
