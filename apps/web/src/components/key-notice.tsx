// Where every screen sends a Learner whose AI key is missing: Configurações, which stores the hosted
// profile's key in the browser and explains the local profile's, in the server's configuration
// (docs/adr/0034, #407). In Portuguese (docs/adr/0048). Ported from Grifando
// src/components/settings/KeyRequiredNotice.tsx (74dbb9f).
import { Link } from "@tanstack/react-router";

/** The link to Configurações, styled as the notice that holds it asks. */
export const KeyLink = ({ className }: { readonly className: string }) => (
  <Link className={className} to="/settings">
    Configurar uma chave
  </Link>
);

// What the missing key keeps from the Learner, by the Trainer action that found it missing.
const LEADS = {
  corrections: "Para receber correções, falta uma chave de IA.",
  exercises: "Para gerar exercícios e explicações, falta uma chave de IA.",
} as const;

/** Shown in place of an error line when a Trainer action finds no key (#406). */
export const KeyNotice = ({
  purpose,
}: {
  readonly purpose: keyof typeof LEADS;
}) => (
  <p className="text-ink m-0 text-sm" role="alert">
    {LEADS[purpose]}{" "}
    <KeyLink className="text-pen hover:text-ink font-semibold underline underline-offset-4" />
  </p>
);
