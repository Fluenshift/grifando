// Temas técnicos in Caderno grifado (docs/adr/0054, #406): the technical Practice Prompts by
// Technical Category across the notebook's two pages, each opening /write with its prompt. Ported
// from Grifando src/app/technical/page.tsx (74dbb9f): the bank is packages/core's, and /write
// resolves a prompt from its own URL (docs/adr/0025).
import { TECHNICAL_CATEGORIES } from "@grifando/contract";
import type { TechnicalCategory } from "@grifando/contract";
import { getTechnicalPromptsByCategory } from "@grifando/core/technical-prompts";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useId } from "react";

import { Page, Spread } from "../components/notebook/spread";
import {
  ENGLISH_TECHNICAL_CATEGORIES,
  TECHNICAL_CATEGORY_WORDS,
} from "../words";

// The left page takes the first half of the categories, the right page the rest.
const HALF = Math.ceil(TECHNICAL_CATEGORIES.length / 2);

const CategoryPrompts = ({
  category,
}: {
  readonly category: TechnicalCategory;
}) => {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="mt-7 first-of-type:mt-6">
      <h2
        className="eyebrow m-0"
        id={headingId}
        lang={ENGLISH_TECHNICAL_CATEGORIES.has(category) ? "en" : undefined}
      >
        {TECHNICAL_CATEGORY_WORDS[category]}
      </h2>
      <ul className="mt-1 list-none p-0">
        {getTechnicalPromptsByCategory(category).map((practicePrompt) => (
          <li className="border-rule border-b" key={practicePrompt.id}>
            <Link
              className="group hover:bg-highlighter/15 focus-visible:outline-pen-blue flex items-baseline justify-between gap-5 py-2.5 no-underline focus-visible:outline-2"
              search={{ promptId: practicePrompt.id }}
              to="/write"
            >
              <span className="prose-serif text-ink text-[16.5px]" lang="en">
                {practicePrompt.text}
              </span>
              <span
                aria-hidden="true"
                className="text-ink-3 group-hover:text-pen shrink-0 text-[13px] font-semibold"
              >
                Escrever →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

const TechnicalPage = () => {
  const headingId = useId();

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-7">
      <Spread
        left={
          <Page aria-labelledby={headingId} className="min-w-0" side="left">
            <p className="eyebrow">Treino</p>
            <h1 className="text-heading text-ink mt-1" id={headingId}>
              Temas técnicos
            </h1>
            <p className="text-ink-3 mt-1 max-w-[60ch] text-sm">
              Escreva sobre os assuntos que desenvolvedores explicam no dia a
              dia. Escolha uma proposta para começar.
            </p>
            {TECHNICAL_CATEGORIES.slice(0, HALF).map((category) => (
              <CategoryPrompts category={category} key={category} />
            ))}
          </Page>
        }
        right={
          <Page className="min-w-0" side="right">
            {TECHNICAL_CATEGORIES.slice(HALF).map((category) => (
              <CategoryPrompts category={category} key={category} />
            ))}
          </Page>
        }
      />
    </main>
  );
};

export const Route = createFileRoute("/technical")({
  component: TechnicalPage,
});
