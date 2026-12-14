// Today (`/today`) on the Treino home's notebook (docs/adr/0054, #404): today's challenge and its
// session on the left page, one short piece of writing and then a review, and the Treino on the
// right page, which the review gives to the Exercise's notes (#428). Ported from Grifando src/app/today/page.tsx (74dbb9f); the challenge comes from the
// server (docs/adr/0025).
import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { sampleLimitsFor } from "../features/academy/sample-limits";
import { TodaySession } from "../features/academy/today-session";
import { loadTreinoIfAvailable } from "../features/academy/treino-notebook";

const routeApi = getRouteApi("/today");

const TodayPage = () => {
  const { challenge, treino } = routeApi.useLoaderData();
  const { sampleLimits } = routeApi.useRouteContext();

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-7">
      <TodaySession
        challenge={challenge}
        sampleLimits={sampleLimits}
        treino={treino}
      />
    </main>
  );
};

export const Route = createFileRoute("/today")({
  beforeLoad: ({ context }) => sampleLimitsFor(context.academyClient),
  loader: async ({ context }) => {
    const [challenge, treino] = await Promise.all([
      context.academyClient.getDailyChallenge(),
      loadTreinoIfAvailable(context.academyClient),
    ]);
    return { challenge, treino };
  },
  component: TodayPage,
  preloadStaleTime: 0,
});
