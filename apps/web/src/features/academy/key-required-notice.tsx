// Shown in place of an error line when a Trainer action finds no key, in Portuguese (docs/adr/0048,
// #406). Ported from Grifando src/components/settings/KeyRequiredNotice.tsx (74dbb9f). It leads to
// Configurações, which stores the hosted profile's key in the browser and explains the local
// profile's, in the server's configuration (docs/adr/0034, #407).
import { Link } from "@tanstack/react-router";

export const KeyRequiredNotice = () => (
  <p className="text-ink m-0 text-sm" role="alert">
    Para receber correções, falta uma chave de IA.{" "}
    <Link
      className="text-pen hover:text-ink font-semibold underline underline-offset-4"
      to="/settings"
    >
      Configurar uma chave
    </Link>
  </p>
);
