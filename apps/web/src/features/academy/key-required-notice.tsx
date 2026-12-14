// Shown in place of an error line when a Trainer action finds no key, in Portuguese (docs/adr/0048,
// #406). Ported from Grifando src/components/settings/KeyRequiredNotice.tsx (74dbb9f). The hosted
// profile's key lives in the browser, which /settings stores; the local profile's lives in the
// server's configuration, which /setup explains (docs/adr/0034).
import { Link, useRouteContext } from "@tanstack/react-router";

export const KeyRequiredNotice = () => {
  const deployProfile = useRouteContext({
    from: "__root__",
    select: (context) => context.deployProfile,
  });

  return (
    <p className="text-ink m-0 text-sm" role="alert">
      Para receber correções, falta uma chave de IA.{" "}
      <Link
        className="text-pen hover:text-ink font-semibold underline underline-offset-4"
        to={deployProfile === "hosted" ? "/settings" : "/setup"}
      >
        Configurar uma chave
      </Link>
    </p>
  );
};
