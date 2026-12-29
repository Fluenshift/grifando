// Falar in Caderno grifado (docs/adr/0054, docs/adr/0063, #499): one minute of speech about the
// Learner's day at work on the Treino notebook's left page, its results there too, and the Treino
// on the right page, as Explicar código lays them.
import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useId } from "react";

import { Page, Spread } from "../components/notebook/spread";
import { sampleLimitsFor } from "../features/academy/sample-limits";
import { SpeakingPractice } from "../features/academy/speaking-practice";
import {
  TreinoRightPage,
  loadTreinoIfAvailable,
} from "../features/academy/treino-notebook";

const routeApi = getRouteApi("/speaking");

const SpeakingPage = () => {
  const { treino } = routeApi.useLoaderData();
  const { sampleLimits } = routeApi.useRouteContext();
  const headingId = useId();

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-7">
      <Spread
        left={
          <Page aria-labelledby={headingId} className="min-w-0" side="left">
            <p className="eyebrow">Treino</p>
            <h1 className="text-heading text-ink mt-1" id={headingId}>
              Falar
            </h1>
            <p className="text-ink-3 mt-1 mb-6 max-w-[60ch] text-sm">
              Conte em inglês, em até um minuto, como foi seu dia de trabalho: o
              que você fez, o que travou e o que vem depois.
            </p>
            <SpeakingPractice sampleLimits={sampleLimits} />
          </Page>
        }
        right={<TreinoRightPage treino={treino} />}
      />
    </main>
  );
};

export const Route = createFileRoute("/speaking")({
  beforeLoad: ({ context }) => sampleLimitsFor(context.academyClient),
  loader: async ({ context }) => ({
    treino: await loadTreinoIfAvailable(context.academyClient),
  }),
  component: SpeakingPage,
});
