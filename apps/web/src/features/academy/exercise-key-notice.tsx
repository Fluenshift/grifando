// Shown in place of an error line when the Exercise's Trainer call finds no key, in Portuguese
// with the Exercise (docs/adr/0048). The hosted profile's key lives in the browser, which
// /settings stores; the local profile's lives in the server's configuration, which /setup explains
// (docs/adr/0034).
import { Link, useRouteContext } from "@tanstack/react-router";

export const ExerciseKeyNotice = () => {
  const deployProfile = useRouteContext({
    from: "__root__",
    select: (context) => context.deployProfile,
  });

  return (
    <p className="text-ink m-0 text-sm" role="alert">
      Para gerar exercícios e explicações, falta uma chave de IA.{" "}
      <Link
        className="text-pen hover:text-ink font-semibold underline underline-offset-4"
        to={deployProfile === "hosted" ? "/settings" : "/setup"}
      >
        Configurar uma chave
      </Link>
    </p>
  );
};
