// The hosted profile's old privacy page. Configurações holds it now, on its right page, in both
// Deploy Profiles (docs/adr/0046, decision 3.1, #407), so an old link leads there, at the privacy
// page.
import { createFileRoute, redirect } from "@tanstack/react-router";

import { PRIVACY_ANCHOR } from "../features/privacy/privacy-anchor";

export const Route = createFileRoute("/privacy")({
  beforeLoad: () => {
    throw redirect({ hash: PRIVACY_ANCHOR, replace: true, to: "/settings" });
  },
});
