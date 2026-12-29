// The Exercise (`/exercises`) in Caderno grifado (docs/adr/0054, #405): the worksheet on the left
// page, one Exercise of the round at a time, and its notes on the right page, the Mistake Pattern
// it practices and the round. `category` narrows it to one Error Category, as Progresso's chart
// links it (#495). Ported from Grifando src/app/exercises/page.tsx (74dbb9f).
import { ERROR_CATEGORIES } from "@grifando/contract";
import type { ErrorCategory } from "@grifando/contract";
import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";
import { useId } from "react";

import { Page, Spread } from "../components/notebook/spread";
import { ExerciseNotes } from "../features/academy/exercise-notes";
import {
  ExerciseWorksheet,
  useExercisePractice,
} from "../features/academy/exercise-practice";
import { ERROR_CATEGORY_WORDS } from "../words";

const routeApi = getRouteApi("/exercises");

const isErrorCategory = (value: unknown): value is ErrorCategory =>
  ERROR_CATEGORIES.some((category) => category === value);

const ExercisesPage = () => {
  const { category } = routeApi.useSearch();
  const practice = useExercisePractice(
    category === undefined ? {} : { errorCategory: category }
  );
  const titleId = useId();

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-7">
      <Spread
        left={
          <Page aria-labelledby={titleId} className="min-w-0" side="left">
            {category === undefined ? null : (
              <p className="text-ink-2 mb-5 text-sm">
                {`Só erros de ${ERROR_CATEGORY_WORDS[category].toLowerCase()}. `}
                <Link
                  className="text-pen hover:text-ink font-semibold underline underline-offset-4"
                  search={{}}
                  to="/exercises"
                >
                  Ver todos
                </Link>
              </p>
            )}
            <ExerciseWorksheet
              practice={practice}
              title="h1"
              titleId={titleId}
            />
          </Page>
        }
        right={<ExerciseNotes practice={practice} />}
      />
    </main>
  );
};

export const Route = createFileRoute("/exercises")({
  component: ExercisesPage,
  validateSearch: (
    search: Record<string, unknown>
  ): { readonly category?: ErrorCategory } =>
    isErrorCategory(search.category) ? { category: search.category } : {},
});
