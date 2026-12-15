// Configurações, the one settings area of both Deploy Profiles (docs/adr/0046, decision 3.1, #407):
// a page of the notebook in Caderno grifado (docs/adr/0054), in Portuguese (docs/adr/0048). The left
// page holds the AI key: the visitor's own, kept in this browser, in the hosted profile
// (docs/adr/0034), and the models the server's keys run in the local profile. The right page is
// the profile's privacy page. It replaces the hosted key settings and privacy page and the local
// Setup & privacy page, whose paths lead here.
import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { Spread } from "../components/notebook/spread";
import { HostedPrivacy, LocalPrivacy } from "../features/privacy/privacy-pages";
import { KeySettings } from "../features/settings/key-settings";
import { ServerModels } from "../features/settings/server-models";

const routeApi = getRouteApi("/settings");

const SettingsPage = () => {
  const settings = routeApi.useLoaderData();

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-7">
      {settings.deployProfile === "hosted" ? (
        <Spread left={<KeySettings />} right={<HostedPrivacy />} />
      ) : (
        <Spread
          left={<ServerModels setup={settings.setup} />}
          right={<LocalPrivacy setup={settings.setup} />}
        />
      )}
    </main>
  );
};

export const Route = createFileRoute("/settings")({
  // Only the local server holds the keys, so only it reports their models (GET /api/setup).
  loader: async ({ context }) =>
    context.deployProfile === "hosted"
      ? { deployProfile: "hosted" as const }
      : {
          deployProfile: "local" as const,
          setup: await context.evaluationClient.getSetupStatus(),
        },
  component: SettingsPage,
});
