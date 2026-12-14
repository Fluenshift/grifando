// What a failed Evaluation request tells the Learner, in Portuguese (docs/adr/0048): the
// Writing Desk and Coletados (#450) both submit work Writing Samples through
// `POST /api/evaluations` and read its failures the same way.
import { MissingAIKeyError } from "../settings/ai-key-store";
import { EvaluationRequestError } from "./evaluation-client";

const evaluationFailureMessages = new Map([
  [
    "provider-timeout",
    "O provedor demorou demais. Espere um pouco e tente de novo.",
  ],
  [
    "provider-unavailable",
    "O provedor está fora do ar por um momento. Espere um pouco e tente de novo.",
  ],
  [
    "forbidden",
    "O servidor bloqueou este pedido. Abra o app pelo endereço local.",
  ],
  [
    "configuration-missing",
    "A configuração do provedor está incompleta. Abra a configuração para continuar.",
  ],
  [
    "provider-rate-limited",
    "O provedor está limitando os pedidos. Espere um pouco e tente de novo.",
  ],
  [
    "provider-credits-exhausted",
    "Acabaram os créditos da OpenRouter ou o limite da chave. Confira o saldo e o limite.",
  ],
  [
    "provider-rejected",
    "O provedor recusou este pedido. Confira os logs do servidor antes de tentar de novo.",
  ],
  [
    "invalid-assessment",
    "O provedor devolveu uma avaliação inválida. Tente mais uma vez; se repetir, confira os logs do servidor.",
  ],
  [
    "persistence-failure",
    "Não foi possível salvar a avaliação. Confira o armazenamento do servidor antes de tentar de novo.",
  ],
  [
    "provider-output-incomplete",
    "O provedor parou antes de terminar. Tente mais uma vez; se repetir, use um texto mais curto.",
  ],
]);

export const JUDGE_KEY_REQUIRED =
  "Para avaliar seu texto, falta uma chave da OpenRouter.";

const RETRY = "Confira a conexão e tente de novo.";

export const UNREACHABLE =
  "Não foi possível falar com o servidor. Confira a conexão e tente de novo.";

// The hosted Judge runs on the visitor's OpenRouter key (docs/adr/0035): the browser holds none,
// or the server found none in the request.
export const needsJudgeKey = (error: unknown) =>
  error instanceof MissingAIKeyError ||
  (error instanceof EvaluationRequestError &&
    error.code === "AI_JUDGE_KEY_REQUIRED");

/** A failed Evaluation request, in Portuguese (docs/adr/0048). */
export const describeEvaluationFailure = (error: unknown) => {
  if (needsJudgeKey(error)) {
    return JUDGE_KEY_REQUIRED;
  }
  if (error instanceof TypeError) {
    return UNREACHABLE;
  }
  if (error instanceof EvaluationRequestError) {
    return evaluationFailureMessages.get(error.code) ?? RETRY;
  }
  return RETRY;
};
