// The Academy's writing page for a Practice Prompt: a technical prompt or today's challenge. Ported
// from Grifando src/app/write/page.tsx (74dbb9f): the page reads `promptId` and `mode` from its own
// URL, a technical prompt comes from the bank of packages/core, and the daily challenge from the
// server (docs/adr/0025). Free writing, with no Practice Prompt, merged into the Writing Desk,
// which marks a text as practice (ADR 0046, decision 3.3; #401), so /write without one leads there.
import { findTechnicalPromptById } from "@grifando/core/technical-prompts";
import { createFileRoute, getRouteApi, redirect } from "@tanstack/react-router";

import { PageHeader, PageShell } from "../features/academy/page-header";
import { PracticeWriting } from "../features/academy/practice-writing";
import type { InitialPracticePrompt } from "../features/academy/practice-writing";
import { sampleLimitsFor } from "../features/academy/sample-limits";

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

const headingFor = (practicePrompt: InitialPracticePrompt) =>
  practicePrompt.promptType === "DAILY_CHALLENGE"
    ? {
        description:
          "Answer the prompt in your own words. Mistakes you make here feed your review.",
        title: "Today’s challenge",
      }
    : {
        description:
          "Explain it the way you would to a teammate — clear beats fancy.",
        title: "Technical English",
      };

const WritePage = () => {
  const initialPracticePrompt = routeApi.useLoaderData();
  const { sampleLimits } = routeApi.useRouteContext();
  const heading = headingFor(initialPracticePrompt);

  return (
    <PageShell>
      <PageHeader description={heading.description} title={heading.title} />
      <PracticeWriting
        initialPracticePrompt={initialPracticePrompt}
        sampleLimits={sampleLimits}
      />
    </PageShell>
  );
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
  loader: ({ context, deps }): Promise<InitialPracticePrompt> => {
    const technicalPrompt = technicalPromptOf(deps);
    if (technicalPrompt !== undefined) {
      return Promise.resolve({
        promptText: technicalPrompt.text,
        promptType: "TECHNICAL",
        technicalCategory: technicalPrompt.category,
      });
    }
    return context.academyClient.getDailyChallenge();
  },
  component: WritePage,
  preloadStaleTime: 0,
});
