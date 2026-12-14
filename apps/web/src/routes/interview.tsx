// Entrevista, a mock technical interview in English, in Caderno grifado (docs/adr/0054, #406),
// restyled and translated only, since ADR 0046 defers it: the interview on the Treino notebook's
// left page and the Treino on the right. Ported from Grifando src/app/interview/page.tsx (74dbb9f);
// the feedback on how the Learner said it is each answer's Evaluation (docs/adr/0010).
import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useId } from "react";

import { Page, Spread } from "../components/notebook/spread";
import { InterviewPractice } from "../features/academy/interview-practice";
import { sampleLimitsFor } from "../features/academy/sample-limits";
import {
  TreinoRightPage,
  loadTreinoIfAvailable,
} from "../features/academy/treino-notebook";

const routeApi = getRouteApi("/interview");

const InterviewPage = () => {
  const { treino } = routeApi.useLoaderData();
  const { sampleLimits } = routeApi.useRouteContext();
  const headingId = useId();

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-7">
      <Spread
        left={
          <Page aria-labelledby={headingId} className="min-w-0" side="left">
            <p className="eyebrow">Treino</p>
            <h1 className="text-heading text-ink mt-1 mb-4" id={headingId}>
              Entrevista
            </h1>
            <InterviewPractice sampleLimits={sampleLimits} />
          </Page>
        }
        right={<TreinoRightPage treino={treino} />}
      />
    </main>
  );
};

export const Route = createFileRoute("/interview")({
  beforeLoad: ({ context }) => sampleLimitsFor(context.academyClient),
  loader: async ({ context }) => ({
    treino: await loadTreinoIfAvailable(context.academyClient),
  }),
  component: InterviewPage,
});
