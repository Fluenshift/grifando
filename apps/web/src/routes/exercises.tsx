// The Exercise (`/exercises`) in Caderno grifado (docs/adr/0054, #405): the worksheet on the left
// page, one Exercise of the round at a time, and its notes on the right page, the Mistake Pattern
// it practices and the round. Ported from Grifando src/app/exercises/page.tsx (74dbb9f).
import { createFileRoute } from "@tanstack/react-router";
import { useId } from "react";

import { Page, Spread } from "../components/notebook/spread";
import { ExerciseNotes } from "../features/academy/exercise-notes";
import {
  ExerciseWorksheet,
  useExercisePractice,
} from "../features/academy/exercise-practice";

const ExercisesPage = () => {
  const practice = useExercisePractice();
  const titleId = useId();

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-7">
      <Spread
        left={
          <Page aria-labelledby={titleId} className="min-w-0" side="left">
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
});
