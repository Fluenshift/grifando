// The Academy's writing page for a Practice Prompt, in Caderno grifado (docs/adr/0054, #406): the
// prompt and its sheet on the Treino notebook's left page, then the text's results there, and the
// Treino on the right page, as Today lays them. Ported from Grifando src/app/write/page.tsx
// (74dbb9f): the page reads `promptId` and `mode` from its own URL, a technical prompt comes from
// the bank of packages/core, and the daily challenge from the server (docs/adr/0025). Free
// writing, with no Practice Prompt, merged into the Writing Desk, which marks a text as practice
// (ADR 0046, decision 3.3; #401), so /write without one leads there.
import type { DailyChallenge, TechnicalCategory } from "@grifando/contract";
import { findTechnicalPromptById } from "@grifando/core/technical-prompts";
import { createFileRoute, getRouteApi, redirect } from "@tanstack/react-router";
import { useId } from "react";

import { Page, Spread } from "../components/notebook/spread";
import { PracticeWriting } from "../features/academy/practice-writing";
import { sampleLimitsFor } from "../features/academy/sample-limits";
import {
  TreinoDateline,
  TreinoRightPage,
  loadTreinoIfAvailable,
} from "../features/academy/treino-notebook";
import {
  ENGLISH_TECHNICAL_CATEGORIES,
  TECHNICAL_CATEGORY_WORDS,
} from "../words";

/** The Practice Prompt a /write page answers: today's challenge or a technical prompt. */
type PracticePrompt =
  | DailyChallenge
  | {
      readonly promptText: string;
      readonly promptType: "TECHNICAL";
      readonly technicalCategory: TechnicalCategory;
    };

interface WriteSearch {
  readonly mode?: "daily";
  readonly promptId?: string;
}

const routeApi = getRouteApi("/write");

/** The technical prompt the search names, when the bank holds it. */
const technicalPromptOf = (search: WriteSearch) =>
  search.promptId === undefined
    ? undefined
    : findTechnicalPromptById(search.promptId);

// The line above the prompt's heading: today's date for the daily challenge, the topic otherwise.
const PromptDateline = ({
  practicePrompt,
}: {
  readonly practicePrompt: PracticePrompt;
}) =>
  practicePrompt.promptType === "DAILY_CHALLENGE" ? (
    <TreinoDateline />
  ) : (
    <p className="eyebrow">
      {"Treino · "}
      <span
        lang={
          ENGLISH_TECHNICAL_CATEGORIES.has(practicePrompt.technicalCategory)
            ? "en"
            : undefined
        }
      >
        {TECHNICAL_CATEGORY_WORDS[practicePrompt.technicalCategory]}
      </span>
    </p>
  );

const WritePage = () => {
  const { practicePrompt, treino } = routeApi.useLoaderData();
  const { sampleLimits } = routeApi.useRouteContext();
  const headingId = useId();

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-7">
      <Spread
        left={
          <Page aria-labelledby={headingId} className="min-w-0" side="left">
            <PromptDateline practicePrompt={practicePrompt} />
            <h1 className="text-heading text-ink mt-1" id={headingId}>
              {practicePrompt.promptType === "DAILY_CHALLENGE"
                ? "Desafio de hoje"
                : "Tema técnico"}
            </h1>
            <p
              className="prose-serif text-ink mt-4 mb-6 text-[19px] leading-[1.65]"
              lang="en"
            >
              {practicePrompt.promptText}
            </p>
            <PracticeWriting sampleLimits={sampleLimits} />
          </Page>
        }
        right={<TreinoRightPage treino={treino} />}
      />
    </main>
  );
};

// The Practice Prompt the search names: a technical one from the bank, or today's challenge.
const practicePromptFor = (
  search: WriteSearch,
  readDailyChallenge: () => Promise<DailyChallenge>
): Promise<PracticePrompt> => {
  const technicalPrompt = technicalPromptOf(search);
  return technicalPrompt === undefined
    ? readDailyChallenge()
    : Promise.resolve({
        promptText: technicalPrompt.text,
        promptType: "TECHNICAL",
        technicalCategory: technicalPrompt.category,
      });
};

export const Route = createFileRoute("/write")({
  validateSearch: (search: Record<string, unknown>): WriteSearch => ({
    ...(search["mode"] === "daily" ? { mode: "daily" } : {}),
    ...(typeof search["promptId"] === "string"
      ? { promptId: search["promptId"] }
      : {}),
  }),
  loaderDeps: ({ search }) => search,
  beforeLoad: ({ context, search }) => {
    if (search.mode !== "daily" && technicalPromptOf(search) === undefined) {
      throw redirect({ replace: true, to: "/" });
    }
    return sampleLimitsFor(context.academyClient);
  },
  loader: async ({ context, deps }) => {
    const [practicePrompt, treino] = await Promise.all([
      practicePromptFor(deps, () => context.academyClient.getDailyChallenge()),
      loadTreinoIfAvailable(context.academyClient),
    ]);
    return { practicePrompt, treino };
  },
  component: WritePage,
  preloadStaleTime: 0,
});
