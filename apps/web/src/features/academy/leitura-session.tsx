// Leitura's session (docs/adr/0062, #520, #521): read an Article's excerpt, do its Exercises, then
// write about it. The Article keeps the left page through the three steps, so its title, author,
// link and licence stay in sight (RD-14, RD-16); the right page holds the step. In Portuguese
// (docs/adr/0048); the Article itself is English.
import { TECHNICAL_CATEGORIES } from "@grifando/contract";
import type {
  Article,
  NextArticle,
  SampleLimits,
  TechnicalCategory,
} from "@grifando/contract";
import { useRouteContext } from "@tanstack/react-router";
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";

import {
  BUTTON,
  SECONDARY_BUTTON,
  SUBMIT_BUTTON,
} from "../../components/notebook/buttons";
import { Page, Spread } from "../../components/notebook/spread";
import { TECHNICAL_CATEGORY_WORDS } from "../../words";
import { academyFailureMessage } from "./academy-failure";
import { ExerciseWorksheet, useExercisePractice } from "./exercise-practice";
import { PracticeWriting } from "./practice-writing";

const STEPS = [
  { kind: "read", label: "Ler" },
  { kind: "practice", label: "Praticar" },
  { kind: "write", label: "Escrever" },
] as const;

type Step = (typeof STEPS)[number]["kind"];

const SOURCE_WORDS = {
  arxiv: { excerpt: "Resumo de", place: "no arXiv" },
  wikipedia: { excerpt: "Trecho de", place: "na Wikipedia" },
} as const;

const LINK =
  "text-pen hover:text-ink focus-visible:outline-pen-blue font-semibold underline underline-offset-4 focus-visible:outline-2";

const FAILURE = "Não deu para buscar um artigo agora. Tente de novo.";

const isTopic = (value: string): value is TechnicalCategory =>
  TECHNICAL_CATEGORIES.some((category) => category === value);

/** What the last search asked, which an empty answer names. */
interface Search {
  readonly advanced: boolean;
  readonly topic: TechnicalCategory;
}

// The Article's credit: whose text it is, where it came from and under which licence.
const Credit = ({ article }: { readonly article: Article }) => {
  const { excerpt, place } = SOURCE_WORDS[article.source];
  return (
    <p className="border-rule text-ink-2 mt-6 border-t pt-4 text-sm leading-relaxed">
      {`${excerpt} `}
      <a className={LINK} href={article.url} rel="noreferrer" target="_blank">
        <span lang="en">{article.title}</span>
      </a>
      {`, ${place}, por `}
      <span lang="en">{article.author}</span>
      {". Licença "}
      <a
        className={LINK}
        href={article.licence.url}
        rel="noreferrer"
        target="_blank"
      >
        {article.licence.name}
      </a>
      {article.source === "wikipedia"
        ? ". Os exercícios são feitos deste trecho e seguem a mesma licença."
        : "."}
    </p>
  );
};

const ArticlePage = ({ article }: { readonly article: Article }) => {
  const headingId = useId();
  return (
    <Page aria-labelledby={headingId} className="min-w-0" side="left">
      <p className="eyebrow">Treino · Leitura</p>
      <h1 className="text-heading text-ink mt-1" id={headingId} lang="en">
        {article.title}
      </h1>
      <p
        className="prose-serif text-ink mt-4 text-[19px] leading-[1.65] wrap-anywhere"
        lang="en"
      >
        {article.excerpt}
      </p>
      <Credit article={article} />
    </Page>
  );
};

// The left page with no Article on it: why, and what to do.
const NoArticlePage = ({ search }: { readonly search: Search | null }) => {
  const headingId = useId();
  return (
    <Page aria-labelledby={headingId} className="min-w-0" side="left">
      <p className="eyebrow">Treino</p>
      <h1 className="text-heading text-ink mt-1" id={headingId}>
        Leitura
      </h1>
      <p className="text-ink-2 mt-3 max-w-[60ch] text-[15.5px] leading-relaxed">
        Leia um trecho curto em inglês sobre tecnologia, faça quatro exercícios
        tirados dele e escreva o que entendeu.
      </p>
      <output className="text-ink-2 mt-4 block max-w-[60ch] text-[15.5px] leading-relaxed">
        {search === null
          ? "Escolha um tema para começar."
          : `Nenhum artigo${search.advanced ? " avançado" : ""} sobre ${TECHNICAL_CATEGORY_WORDS[search.topic]} agora. Tente outro tema ou volte mais tarde.`}
      </output>
    </Page>
  );
};

const Steps = ({ step }: { readonly step: Step }) => (
  <ol aria-label="Etapas da leitura" className="m-0 flex list-none gap-7 p-0">
    {STEPS.map(({ kind, label }, index) => (
      <li
        aria-current={step === kind ? "step" : undefined}
        className={`border-b-2 pb-2 text-sm ${step === kind ? "border-pen text-ink" : "text-ink-3 border-transparent"}`}
        key={kind}
      >
        <span className="font-mono text-xs">{index + 1}</span> {label}
      </li>
    ))}
  </ol>
);

// The choice of a topic, one of a fixed list, and of the harder source (RD-06).
const TopicForm = ({
  busy,
  error,
  hasArticle,
  last,
  onSearch,
}: {
  readonly busy: boolean;
  readonly error: string | null;
  readonly hasArticle: boolean;
  /** The last search, which the form opens on. */
  readonly last: Search | null;
  readonly onSearch: (search: Search) => void;
}) => {
  const [topic, setTopic] = useState<TechnicalCategory>(
    last?.topic ?? "BACKEND"
  );
  const [advanced, setAdvanced] = useState(last?.advanced ?? false);
  const headingId = useId();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearch({ advanced, topic });
  };

  return (
    <form
      aria-labelledby={headingId}
      className="border-ink-3 mt-8 space-y-4 rounded-md border border-dashed px-5 py-4"
      onSubmit={onSubmit}
    >
      <h2 className="text-heading-sm text-ink" id={headingId}>
        {hasArticle ? "Ler outro artigo" : "Escolha um tema"}
      </h2>
      <label className="text-ink-2 flex flex-wrap items-center gap-2 text-sm">
        Tema
        <select
          className="border-rule bg-paper text-ink rounded-sm border px-2 py-1.5 text-sm"
          onChange={(event) => {
            if (isTopic(event.target.value)) {
              setTopic(event.target.value);
            }
          }}
          value={topic}
        >
          {TECHNICAL_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {TECHNICAL_CATEGORY_WORDS[category]}
            </option>
          ))}
        </select>
      </label>
      <label className="text-ink-2 flex items-start gap-2 text-sm">
        <input
          checked={advanced}
          className="mt-0.5"
          onChange={(event) => {
            setAdvanced(event.target.checked);
          }}
          type="checkbox"
        />
        Avançado: resumos de pesquisas recentes, em inglês mais difícil
      </label>
      {error === null ? null : (
        <p className="text-pen m-0 text-sm" role="alert">
          {error}
        </p>
      )}
      <button
        className={hasArticle ? SECONDARY_BUTTON : SUBMIT_BUTTON}
        disabled={busy}
        type="submit"
      >
        {busy ? "Buscando…" : "Buscar artigo"}
      </button>
    </form>
  );
};

const PracticeStep = ({
  article,
  onWrite,
}: {
  readonly article: Article;
  readonly onWrite: () => void;
}) => {
  const practice = useExercisePractice({ articleId: article.id });
  const { state } = practice;
  const outcomes =
    state.kind === "idle" ? (state.finished?.outcomes ?? []) : [];

  return (
    <ExerciseWorksheet
      finished={
        <div>
          <h2 className="text-heading text-ink">Exercícios concluídos</h2>
          <p className="text-ink-2 mt-3 max-w-[60ch] text-[15.5px] leading-relaxed">
            {`Você acertou ${outcomes.filter(Boolean).length} de ${outcomes.length}. Agora escreva, com suas palavras, sobre o que leu.`}
          </p>
          <button
            className={`${BUTTON} mt-6 cursor-pointer`}
            onClick={onWrite}
            type="button"
          >
            Escrever sobre o artigo
          </button>
        </div>
      }
      practice={practice}
      title="h2"
    />
  );
};

const WriteStep = ({
  article,
  onReadAnother,
  sampleLimits,
}: {
  readonly article: Article;
  readonly onReadAnother: () => void;
  readonly sampleLimits: SampleLimits;
}) => (
  <>
    <h2 className="text-heading text-ink">Escreva sobre o artigo</h2>
    <p className="text-ink-2 mt-2 mb-6 max-w-[60ch] text-[15.5px] leading-relaxed">
      Resuma o trecho ou diga o que você acha dele, em inglês. É treino: o texto
      é avaliado e fica fora do Progresso.
    </p>
    <PracticeWriting
      articleId={article.id}
      label="Seu texto sobre o artigo"
      nextStep={{ label: "Ler outro artigo", onClick: onReadAnother }}
      sampleLimits={sampleLimits}
    />
  </>
);

// The button that opens a step goes with the step before it, so the new step takes the focus.
const StepPage = ({
  children,
  focused,
  step,
}: {
  readonly children: ReactNode;
  /** Whether it takes the focus as it appears: after a search, not as the page loads. */
  readonly focused: boolean;
  readonly step: Step;
}) => {
  const contentRef = useRef<HTMLElement>(null);
  const shownRef = useRef(focused ? null : step);

  useEffect(() => {
    if (shownRef.current !== step) {
      shownRef.current = step;
      contentRef.current?.focus();
    }
  }, [step]);

  return (
    <Page aria-label="Etapa da leitura" className="min-w-0" side="right">
      <Steps step={step} />
      <section
        aria-label={STEPS.find(({ kind }) => kind === step)?.label}
        className="mt-8 outline-none"
        ref={contentRef}
        tabIndex={-1}
      >
        {children}
      </section>
    </Page>
  );
};

export const LeituraSession = ({
  first,
  sampleLimits,
}: {
  readonly first: NextArticle;
  readonly sampleLimits: SampleLimits;
}) => {
  const { academyClient } = useRouteContext({ from: "__root__" });
  const [answer, setAnswer] = useState(first);
  const [step, setStep] = useState<Step>("read");
  const [search, setSearch] = useState<Search | null>(null);
  const [seen, setSeen] = useState<readonly string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const article = answer.status === "article" ? answer.article : null;

  const handleSearch = async (asked: Search) => {
    const skip =
      article === null || seen.includes(article.id)
        ? seen
        : [...seen, article.id];
    setBusy(true);
    setError(null);
    try {
      const found = await academyClient.nextArticle({ ...asked, skip });
      // An Article seen in this visit comes back once the topic has no other: start over.
      setSeen(
        found.status === "article" && skip.includes(found.article.id)
          ? []
          : skip
      );
      setAnswer(found);
      setSearch(asked);
    } catch (error_) {
      setError(academyFailureMessage(error_, FAILURE));
    }
    setBusy(false);
  };

  const topicForm = (
    <TopicForm
      busy={busy}
      error={error}
      hasArticle={article !== null}
      last={search}
      onSearch={(asked) => {
        void handleSearch(asked);
      }}
    />
  );

  if (article === null) {
    return (
      <Spread
        left={<NoArticlePage search={search} />}
        right={
          <Page aria-label="Tema da leitura" className="min-w-0" side="right">
            {topicForm}
          </Page>
        }
      />
    );
  }

  return (
    <Spread
      left={<ArticlePage article={article} />}
      right={
        <StepPage focused={search !== null} step={step}>
          {step === "read" ? (
            <>
              <h2 className="text-heading-sm text-ink">
                Leu o trecho? Pratique com ele
              </h2>
              <p className="text-ink-2 mt-2 max-w-[60ch] text-[15.5px] leading-relaxed">
                São quatro exercícios tirados do que você leu. Depois você
                escreve sobre ele.
              </p>
              <button
                className={`${BUTTON} mt-5 cursor-pointer`}
                disabled={busy}
                onClick={() => {
                  setStep("practice");
                }}
                type="button"
              >
                Fazer os exercícios
              </button>
              {topicForm}
            </>
          ) : null}
          {step === "practice" ? (
            <PracticeStep
              article={article}
              onWrite={() => {
                setStep("write");
              }}
            />
          ) : null}
          {step === "write" ? (
            <WriteStep
              article={article}
              onReadAnother={() => {
                setStep("read");
              }}
              sampleLimits={sampleLimits}
            />
          ) : null}
        </StepPage>
      }
    />
  );
};
