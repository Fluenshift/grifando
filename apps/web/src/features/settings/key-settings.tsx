// Configurações' left page in the hosted profile: the visitor's AI key, where it lives, and how to
// get one (docs/adr/0034, docs/adr/0035). Ported from Grifando src/app/settings/page.tsx (74dbb9f),
// in Portuguese alone (docs/adr/0048, #407). Only an OpenRouter key runs the Judge, so its guide
// comes first.
import { useId } from "react";
import type { ReactNode } from "react";

import { Page } from "../../components/notebook/spread";
import { AIKeyForm } from "./ai-key-form";

const OPENROUTER_KEYS_URL = "https://openrouter.ai/settings/keys";
const AI_STUDIO_URL = "https://aistudio.google.com/apikey";
const ANTHROPIC_CONSOLE_URL = "https://console.anthropic.com/settings/keys";

const ExternalLink = ({
  children,
  href,
}: {
  readonly children: ReactNode;
  readonly href: string;
}) => (
  <a
    className="text-ink hover:text-pen underline underline-offset-4"
    href={href}
    rel="noreferrer"
    target="_blank"
  >
    {children}
  </a>
);

const Note = ({
  children,
  title,
}: {
  readonly children: ReactNode;
  readonly title: string;
}) => {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="mt-8">
      <h2 className="eyebrow m-0" id={headingId}>
        {title}
      </h2>
      <div className="text-ink-2 mt-2 max-w-[60ch] space-y-2 text-sm leading-relaxed">
        {children}
      </div>
    </section>
  );
};

const Steps = ({ children }: { readonly children: ReactNode }) => (
  <ol className="list-decimal space-y-1.5 pl-5">{children}</ol>
);

export const KeySettings = () => {
  const headingId = useId();

  return (
    <Page aria-labelledby={headingId} className="min-w-0" side="left">
      <p className="eyebrow">Configurações</p>
      <h1 className="text-heading text-ink mt-1" id={headingId}>
        Sua chave de IA
      </h1>
      <p className="text-ink-3 mt-1 max-w-[60ch] text-sm">
        A avaliação dos seus textos e o Treino rodam em modelos de IA, com a sua
        própria chave. Uma chave do OpenRouter roda tudo; uma chave do Gemini ou
        da Anthropic roda só o Treino: exercícios, explicações e perguntas de
        entrevista.
      </p>

      <AIKeyForm />

      <Note title="Onde sua chave fica">
        <p>
          Sua chave fica só neste navegador. Ela vai junto de cada pedido de IA,
          segue direto para o seu provedor e nunca é guardada nem registrada do
          nosso lado. Remova quando quiser.
        </p>
      </Note>

      <Note title="Antes de usar uma chave grátis">
        <p>
          No plano gratuito do Gemini, o Google pode usar o que você envia para
          melhorar os produtos dele. Use uma chave paga ou a Anthropic para
          qualquer coisa sensível.
        </p>
      </Note>

      <Note title="Como pegar uma chave do OpenRouter">
        <Steps>
          <li>
            Abra o{" "}
            <ExternalLink href={OPENROUTER_KEYS_URL}>OpenRouter</ExternalLink> e
            entre na sua conta.
          </li>
          <li>Adicione créditos: o OpenRouter cobra por pedido.</li>
          <li>
            Crie uma chave, cole aqui, escolha OpenRouter e clique em Salvar e
            testar.
          </li>
        </Steps>
      </Note>

      <Note title="Como pegar uma chave grátis do Gemini">
        <Steps>
          <li>
            Abra o{" "}
            <ExternalLink href={AI_STUDIO_URL}>Google AI Studio</ExternalLink> e
            entre com sua conta Google.
          </li>
          <li>
            Clique em &ldquo;<span lang="en">Create API key</span>&rdquo;.
          </li>
          <li>
            Copie a chave, cole aqui, escolha Gemini e clique em Salvar e
            testar.
          </li>
        </Steps>
      </Note>

      <p className="text-ink-3 mt-6 text-sm">
        Usa a Anthropic? Crie uma chave no{" "}
        <ExternalLink href={ANTHROPIC_CONSOLE_URL}>
          Anthropic Console
        </ExternalLink>
        .
      </p>
    </Page>
  );
};
