// Explicar código in Caderno grifado (docs/adr/0054, #406): the snippet and the Learner's
// explanation on the Treino notebook's left page, then the explanation's results there, and the
// Treino on the right page, as /write lays them. Ported from Grifando src/app/explain-code/page.tsx
// (74dbb9f); it reads the Deploy Profile's caps before it loads, as /write does (docs/adr/0006).
import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useId } from "react";

import { Page, Spread } from "../components/notebook/spread";
import { ExplainCodePractice } from "../features/academy/explain-code-practice";
import { sampleLimitsFor } from "../features/academy/sample-limits";
import {
  TreinoRightPage,
  loadTreinoIfAvailable,
} from "../features/academy/treino-notebook";

const routeApi = getRouteApi("/explain-code");

const ExplainCodePage = () => {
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
              Explicar código
            </h1>
            <p className="text-ink-3 mt-1 mb-6 max-w-[60ch] text-sm">
              Cole um trecho pequeno de código e explique em inglês o que ele
              faz, como faria num code review.
            </p>
            <ExplainCodePractice sampleLimits={sampleLimits} />
          </Page>
        }
        right={<TreinoRightPage treino={treino} />}
      />
    </main>
  );
};

export const Route = createFileRoute("/explain-code")({
  beforeLoad: ({ context }) => sampleLimitsFor(context.academyClient),
  loader: async ({ context }) => ({
    treino: await loadTreinoIfAvailable(context.academyClient),
  }),
  component: ExplainCodePage,
});
