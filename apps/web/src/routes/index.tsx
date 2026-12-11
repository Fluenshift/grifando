// The Writing Desk at the root (docs/adr/0054, #400). Ported from PE apps/web/src/routes/index.tsx
// (5e831bb).
import {
  createFileRoute,
  getRouteApi,
  useRouter,
} from "@tanstack/react-router";

import { WritingDesk } from "../features/evaluations/writing-desk";

const routeApi = getRouteApi("/");

const WritingDeskPage = () => {
  const { setupStatus } = routeApi.useLoaderData();
  const { evaluationClient } = routeApi.useRouteContext();
  const router = useRouter();

  return (
    <WritingDesk
      evaluationClient={evaluationClient}
      // History and Progress hold the Evaluations now; their next visit reloads them.
      onEvaluationCreated={() => {
        void router.invalidate();
      }}
      setupStatus={setupStatus}
    />
  );
};

export const Route = createFileRoute("/")({
  component: WritingDeskPage,
  loader: async ({ context }) => ({
    setupStatus: await context.evaluationClient.getSetupStatus(),
  }),
  preloadStaleTime: 0,
});
