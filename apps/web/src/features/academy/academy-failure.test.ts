// The Portuguese words for a failed Academy request (docs/adr/0048): the server writes its
// messages in English, so a screen in Portuguese reads the failure's status and code instead.
import { describe, expect, it } from "vitest";

import { AcademyRequestError } from "./academy-client";
import { academyFailureMessage } from "./academy-failure";

const FALLBACK = "Algo deu errado. Tente de novo.";

const coded = (status: number, code: string) =>
  new AcademyRequestError(status, { code, error: "The server's English." });

describe("academyFailureMessage", () => {
  it("says what each failure of the Trainer's key asks of the Learner", () => {
    expect(
      [
        coded(400, "AI_KEY_INVALID"),
        coded(401, "AI_KEY_REJECTED"),
        coded(429, "AI_QUOTA_EXCEEDED"),
        coded(503, "AI_UNAVAILABLE"),
      ].map((error) => academyFailureMessage(error, FALLBACK))
    ).toEqual([
      "Essa chave de IA não parece certa. Confira a chave nas Configurações.",
      "O provedor de IA recusou a chave. Confira a chave nas Configurações.",
      "A chave de IA esgotou a cota por agora. Tente mais tarde ou use outra chave.",
      "O provedor de IA está ocupado agora. Tente de novo em um minuto.",
    ]);
  });

  // The hosted session gate (docs/adr/0032) answers every API request without a valid session
  // this way, and no retry can pass it: only a reload brings a new session.
  it("asks to reload the page once the hosted session expired", () => {
    expect(
      academyFailureMessage(
        new AcademyRequestError(401, {
          code: "SESSION_REQUIRED",
          error: "Session expired. Reload the page.",
        }),
        FALLBACK
      )
    ).toBe("Sua sessão expirou. Recarregue a página.");
  });

  it("asks to wait when the server limits the requests", () => {
    expect(
      academyFailureMessage(
        new AcademyRequestError(429, { error: "Too many requests." }),
        FALLBACK
      )
    ).toBe("Muitos pedidos em pouco tempo. Espere um pouco e tente de novo.");
  });

  it("falls back to the screen's own words for any other failure", () => {
    expect(
      [
        new AcademyRequestError(500, { error: "Something went wrong." }),
        coded(401, "AI_SOMETHING_NEW"),
        new Error("offline"),
      ].map((error) => academyFailureMessage(error, FALLBACK))
    ).toEqual([FALLBACK, FALLBACK, FALLBACK]);
  });
});
