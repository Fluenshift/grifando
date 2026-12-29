// Repetir em voz alta in Caderno grifado (docs/adr/0054, docs/adr/0063, #500): the Learner's own
// corrected sentences to hear and repeat on the left page, and the Treino on the right one.
import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useId } from "react";

import { Page, Spread } from "../components/notebook/spread";
import { loadCorrectedSentences } from "../features/academy/corrected-sentences";
import { ShadowingPractice } from "../features/academy/shadowing-practice";
import {
  TreinoRightPage,
  loadTreinoIfAvailable,
} from "../features/academy/treino-notebook";

const routeApi = getRouteApi("/shadowing");

const ShadowingPage = () => {
  const { sentences, treino } = routeApi.useLoaderData();
  const headingId = useId();

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-7">
      <Spread
        left={
          <Page aria-labelledby={headingId} className="min-w-0" side="left">
            <p className="eyebrow">Treino</p>
            <h1 className="text-heading text-ink mt-1" id={headingId}>
              Repetir em voz alta
            </h1>
            <p className="text-ink-3 mt-1 mb-6 max-w-[60ch] text-sm">
              Suas frases, já corrigidas. Ouça, repita junto e grave sua voz
              para comparar.
            </p>
            <ShadowingPractice sentences={sentences} />
          </Page>
        }
        right={<TreinoRightPage treino={treino} />}
      />
    </main>
  );
};

export const Route = createFileRoute("/shadowing")({
  loader: async ({ context }) => {
    const [sentences, treino] = await Promise.all([
      loadCorrectedSentences(context.evaluationClient),
      loadTreinoIfAvailable(context.academyClient),
    ]);
    return { sentences, treino };
  },
  component: ShadowingPage,
  preloadStaleTime: 0,
});
