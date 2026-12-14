// The Treino home (`/academy`) in Caderno grifado (docs/adr/0054, #404): the smaller Academy home
// of ADR 0046, decision 3.2, which replaces the Overview dashboard. The left page holds today's
// challenge and Começar a escrever, which opens Today on the same notebook; the right page holds
// the Exercises, three Mistake Patterns to review and the other Treino modes. The Writing Desk
// keeps / (docs/adr/0025).
import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";
import { useId } from "react";

import { BUTTON } from "../components/notebook/buttons";
import { Page, Spread } from "../components/notebook/spread";
import {
  TreinoDateline,
  TreinoRightPage,
  loadTreino,
} from "../features/academy/treino-notebook";

const routeApi = getRouteApi("/academy");

const TreinoHome = () => {
  const { dailyChallenge, treino } = routeApi.useLoaderData();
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
              className="prose-serif text-ink mt-4 text-[19px] leading-[1.65]"
              lang="en"
            >
              {dailyChallenge.promptText}
            </p>
            <div className="mt-6">
              <Link className={BUTTON} to="/today">
                Começar a escrever
              </Link>
            </div>
          </Page>
        }
        right={<TreinoRightPage treino={treino} />}
      />
    </main>
  );
};

export const Route = createFileRoute("/academy")({
  loader: ({ context }) => loadTreino(context.academyClient),
  component: TreinoHome,
  preloadStaleTime: 0,
});
