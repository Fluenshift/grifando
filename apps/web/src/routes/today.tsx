// Today (`/today`) on the Treino home's notebook (docs/adr/0054, #404): today's challenge and its
// session on the left page, one short piece of writing and then a review, and the Treino on the
// right page. Ported from Grifando src/app/today/page.tsx (74dbb9f); the challenge comes from the
// server (docs/adr/0025).
import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useId } from "react";

import { Page, Spread } from "../components/notebook/spread";
import { sampleLimitsFor } from "../features/academy/sample-limits";
import { TodaySession } from "../features/academy/today-session";
import {
  TreinoDateline,
  TreinoRightPage,
  loadTreino,
} from "../features/academy/treino-notebook";

const routeApi = getRouteApi("/today");

const TodayPage = () => {
  const { challenge, treino } = routeApi.useLoaderData();
  const { sampleLimits } = routeApi.useRouteContext();
  const headingId = useId();

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-7">
      <Spread
        left={
          <Page aria-labelledby={headingId} className="min-w-0" side="left">
            <TreinoDateline />
            <h1 className="text-heading text-ink mt-1" id={headingId}>
              Desafio de hoje
            </h1>
            <p
              className="prose-serif text-ink mt-4 mb-6 text-[19px] leading-[1.65]"
              lang="en"
            >
              {challenge.promptText}
            </p>
            <TodaySession challenge={challenge} sampleLimits={sampleLimits} />
          </Page>
        }
        right={<TreinoRightPage treino={treino} />}
      />
    </main>
  );
};

export const Route = createFileRoute("/today")({
  beforeLoad: ({ context }) => sampleLimitsFor(context.academyClient),
  loader: async ({ context }) => {
    const [challenge, { treino }] = await Promise.all([
      context.academyClient.getDailyChallenge(),
      loadTreino(context.academyClient),
    ]);
    return { challenge, treino };
  },
  component: TodayPage,
  preloadStaleTime: 0,
});
