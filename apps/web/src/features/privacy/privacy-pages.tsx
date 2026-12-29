// Configurações' right page, the privacy page of each Deploy Profile (docs/adr/0046, decision 3.1,
// #407), in Portuguese (docs/adr/0048).
//
// Hosted: what the profile stores, what it sends out, how long it keeps it, and how to delete it
// all (HR-08, docs/adr/0036). Ported from Grifando src/app/privacy/page.tsx (74dbb9f); the copy
// departs from Grifando's where its facts no longer hold: the provider each key reaches
// (docs/adr/0035), the hashed IP the rate limits keep (docs/adr/0033), no analytics
// (docs/adr/0013), and the words of CONTEXT.md. HR-08 keeps an English version, which waits one
// click away below the Portuguese, since the interface speaks one language (docs/adr/0048,
// decision 4).
//
// Local: the facts FR-24 lists, from GET /api/setup. The local server refuses DELETE /api/me
// (#216), so the page offers no deletion.
import type { SetupStatus } from "@grifando/contract";
import { useId } from "react";
import type { ReactNode } from "react";

import { EyebrowSection } from "../../components/notebook/eyebrow-section";
import { Page } from "../../components/notebook/spread";
import { DeleteMyDataButton } from "./delete-my-data-button";
import { PRIVACY_ANCHOR } from "./privacy-anchor";

const PrivacyPage = ({ children }: { readonly children: ReactNode }) => {
  const headingId = useId();

  return (
    <Page
      aria-labelledby={headingId}
      className="min-w-0"
      id={PRIVACY_ANCHOR}
      side="right"
    >
      <h2 className="text-heading text-ink m-0" id={headingId}>
        Privacidade
      </h2>
      {children}
    </Page>
  );
};

const EnglishVersion = () => {
  const headingId = useId();

  return (
    <details className="border-rule mt-8 border-t pt-4">
      <summary className="text-ink-2 hover:text-ink cursor-pointer text-sm font-semibold">
        Versão em inglês{" "}
        <span className="text-ink-3 font-normal" lang="en">
          (English version)
        </span>
      </summary>
      <section aria-labelledby={headingId} className="mt-4" lang="en">
        <h3 className="text-heading-sm text-ink m-0" id={headingId}>
          Privacy
        </h3>
        <p className="text-ink-3 mt-1 max-w-[62ch] text-sm">
          No sign-up, no email. Here is what Grifando keeps, what it sends out,
          and how to wipe it.
        </p>
        <EyebrowSection level={4} title="What we store">
          <p>
            The texts you write, their Evaluations, your Mistake Patterns,
            exercises and attempts, and your interview practice answers. They
            are kept under a random id held in a cookie in your browser. We do
            not ask for or store your name, email or any login.
          </p>
          <p>
            To limit requests, we also keep a hash of your IP address, with
            counts of your recent requests, for 2 days.
          </p>
        </EyebrowSection>
        <EyebrowSection level={4} title="What we send to an AI provider">
          <p>
            To give feedback on your writing and make exercises, your text is
            sent to the AI provider of the key you saved, using your own key. An
            OpenRouter key sends it to OpenRouter, which routes it to the AI
            models that give the feedback and write the exercises. A Gemini or
            Anthropic key sends to Google or Anthropic only what the Academy
            needs to write exercises, explain your answers and ask interview
            questions.
          </p>
          <p>
            OpenRouter says it keeps what you send only if you opt in, but the
            model providers it routes your text to have their own logging and
            retention policies.
          </p>
          <p>
            On Gemini&rsquo;s free tier, Google may use what you send to improve
            its products. Use a paid key or Anthropic for anything sensitive.
          </p>
        </EyebrowSection>
        <EyebrowSection level={4} title="What we never store">
          <p>
            Your AI key. It stays in this browser, travels with each request to
            your provider, and is not saved or logged on our side.
          </p>
          <p>
            Your voice. The speaking exercises use the microphone inside your
            browser only; of what you say, only the text you send to be
            evaluated leaves it.
          </p>
        </EyebrowSection>
        <EyebrowSection level={4} title="Analytics">
          <p>We collect no analytics or telemetry.</p>
        </EyebrowSection>
        <EyebrowSection level={4} title="How long we keep it">
          <p>
            Data is deleted automatically after 90 days without activity. To
            delete it now, use the &ldquo;
            <span lang="pt-BR">Apagar meus dados</span>&rdquo; button above.
          </p>
        </EyebrowSection>
      </section>
    </details>
  );
};

export const HostedPrivacy = () => (
  <PrivacyPage>
    <p className="text-ink-3 mt-1 max-w-[62ch] text-sm">
      Sem cadastro e sem e-mail. Aqui está o que o Grifando guarda, o que envia
      para fora e como apagar tudo.
    </p>
    <EyebrowSection level={3} title="O que guardamos">
      <p>
        Os textos que você escreve, as avaliações, seus padrões de erro, os
        exercícios e as respostas que você dá neles e nas entrevistas de treino.
        Tudo fica ligado a um id aleatório guardado em um cookie no seu
        navegador. Não pedimos nem guardamos nome, e-mail ou login.
      </p>
      <p>
        Para limitar o número de pedidos, também guardamos por 2 dias um hash do
        seu endereço IP, com a contagem dos seus pedidos recentes.
      </p>
    </EyebrowSection>
    <EyebrowSection level={3} title="O que enviamos a um provedor de IA">
      <p>
        Para dar feedback sobre sua escrita e criar exercícios, seu texto é
        enviado ao provedor de IA da chave que você salvou, usando a sua própria
        chave. Uma chave do OpenRouter envia o texto ao OpenRouter, que o
        encaminha aos modelos de IA que dão o feedback e criam os exercícios.
        Uma chave do Gemini ou da Anthropic envia ao Google ou à Anthropic só o
        que o Treino precisa para criar exercícios, explicar suas respostas e
        fazer perguntas de entrevista.
      </p>
      <p>
        O OpenRouter diz que só guarda o que você envia se você ativar essa
        opção, mas os provedores de modelo para os quais ele encaminha seu texto
        têm suas próprias políticas de registro e retenção.
      </p>
      <p>
        No plano gratuito do Gemini, o Google pode usar o que você envia para
        melhorar os produtos dele. Use uma chave paga ou a Anthropic para
        qualquer coisa sensível.
      </p>
    </EyebrowSection>
    <EyebrowSection level={3} title="O que nunca guardamos">
      <p>
        Sua chave de IA. Ela fica só neste navegador, vai junto de cada pedido
        ao seu provedor e não é salva nem registrada do nosso lado.
      </p>
      <p>
        Sua voz. Falar e Repetir em voz alta usam o microfone só no seu
        navegador; do que você fala, só o texto que você manda avaliar sai dele.
      </p>
    </EyebrowSection>
    <EyebrowSection level={3} title="Métricas de uso">
      <p>Não coletamos métricas de uso nem telemetria.</p>
    </EyebrowSection>
    <EyebrowSection level={3} title="Por quanto tempo guardamos">
      <p>
        Os dados são apagados automaticamente após 90 dias sem atividade. Você
        pode apagar tudo agora:
      </p>
      <DeleteMyDataButton />
    </EyebrowSection>
    <EnglishVersion />
  </PrivacyPage>
);

export const LocalPrivacy = ({ setup }: { readonly setup: SetupStatus }) => (
  <PrivacyPage>
    <ul className="text-ink-2 mt-4 max-w-[62ch] list-disc space-y-2.5 pl-5 text-sm leading-relaxed">
      <li>
        Nada é enviado enquanto você digita. Avaliar um texto envia o texto
        inteiro ao provedor {setup.provider}.
      </li>
      {setup.trainer?.configured === true ? (
        <li>
          O Treino envia ao provedor {setup.trainer.provider} os textos de
          treino e, depois que você treina, todas as avaliações também.
        </li>
      ) : null}
      <li>
        As avaliações ficam neste computador, em{" "}
        <code>{setup.dataLocation}</code>, até você apagá-las. Os dados locais
        não têm cópia de segurança.
      </li>
      <li>
        As chaves dos provedores ficam no servidor. Depois do envio, vale a
        política de dados do provedor.
      </li>
      <li>
        Os prompts coletados dos seus agentes de código ficam neste computador
        até você avaliar ou deixar cada um de lado.
      </li>
      <li>
        Sua voz não sai do navegador nem é guardada: de Falar, só vai ao
        provedor o texto que você manda avaliar.
      </li>
      <li>Este app funciona só em localhost e não tem autenticação.</li>
    </ul>
  </PrivacyPage>
);
