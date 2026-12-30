// Leitura (`/leitura`) in Caderno grifado (docs/adr/0054, docs/adr/0062, #520, #521): an Article on
// the notebook's left page and what the Learner does with it on the right one. The page opens on
// the Article that fits the Learner's Findings, or on the choice of a topic.
import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { LeituraSession } from "../features/academy/leitura-session";
import { sampleLimitsFor } from "../features/academy/sample-limits";

const routeApi = getRouteApi("/leitura");

const LeituraPage = () => {
  const { first } = routeApi.useLoaderData();
  const { sampleLimits } = routeApi.useRouteContext();

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-7">
      <LeituraSession first={first} sampleLimits={sampleLimits} />
    </main>
  );
};

export const Route = createFileRoute("/leitura")({
  beforeLoad: ({ context }) => sampleLimitsFor(context.academyClient),
  loader: async ({ context }) => ({
    first: await context.academyClient.nextArticle({}),
  }),
  component: LeituraPage,
  // The session keeps the Article it opened on, so an earlier visit's must not open the next one.
  gcTime: 0,
  preloadStaleTime: 0,
});
