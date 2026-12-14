// The Portuguese words for a failed Academy request (docs/adr/0048). The server writes its
// messages in English (apps/server/src/academy/trainer/credentials.ts and the hosted session
// gate), so a screen in Portuguese reads the failure's status and code instead, and keeps its own
// words for anything else.
import { AcademyRequestError, isKeyRequired } from "./academy-client";

// What each coded failure asks of the Learner: the hosted session gate's (docs/adr/0032), which
// no retry passes, and those of the Trainer's key.
const CODED_FAILURES = new Map([
  ["SESSION_REQUIRED", "Sua sessão expirou. Recarregue a página."],
  [
    "AI_KEY_INVALID",
    "Essa chave de IA não parece certa. Confira a chave nas Configurações.",
  ],
  [
    "AI_KEY_REJECTED",
    "O provedor de IA recusou a chave. Confira a chave nas Configurações.",
  ],
  [
    "AI_QUOTA_EXCEEDED",
    "A chave de IA esgotou a cota por agora. Tente mais tarde ou use outra chave.",
  ],
  [
    "AI_UNAVAILABLE",
    "O provedor de IA está ocupado agora. Tente de novo em um minuto.",
  ],
]);

// The server's own limit on requests (docs/adr/0033), which carries no code.
const RATE_LIMITED =
  "Muitos pedidos em pouco tempo. Espere um pouco e tente de novo.";

/** What a screen in Portuguese says for a failed Academy request, or its own `fallback`. */
export const academyFailureMessage = (
  error: unknown,
  fallback: string
): string => {
  if (!(error instanceof AcademyRequestError)) {
    return fallback;
  }
  const codedFailure =
    error.code === undefined ? undefined : CODED_FAILURES.get(error.code);
  if (codedFailure !== undefined) {
    return codedFailure;
  }
  return error.status === 429 ? RATE_LIMITED : fallback;
};

/**
 * A failed Academy request as a screen shows it: the key notice when the Trainer has no key,
 * otherwise its words in Portuguese, or the screen's own `fallback`.
 */
export const academyFailureNotice = (
  error: unknown,
  fallback: string
): { readonly keyRequired: true } | { readonly errorMessage: string } =>
  isKeyRequired(error)
    ? { keyRequired: true }
    : { errorMessage: academyFailureMessage(error, fallback) };
