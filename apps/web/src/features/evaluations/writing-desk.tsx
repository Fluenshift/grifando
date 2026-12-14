// The Writing Desk in Caderno grifado (docs/adr/0054, #400): Novo texto on a strip of paper above
// the open notebook, where the Learner circles the Text Kind, pastes the text and asks for its
// Evaluation; the notebook below shows the last evaluated text. After an Evaluation the strip
// empties for the next text, and "Revisar este texto" puts the evaluated one back; a failed
// Evaluation keeps the text in the strip. "É treino" sends the text to practice writing instead,
// as free writing at /write did (ADR 0046, decision 3.3; #401): it keeps the practice origin, so
// Progress leaves it out, and practice offers no Text Kind (TK-09). The copy is Portuguese
// (docs/adr/0048). Ported from PE apps/web/src/features/evaluations/writing-desk.tsx (5e831bb).
import { TEXT_KINDS } from "@grifando/contract";
import type { Evaluation, SetupStatus, TextKind } from "@grifando/contract";
import { Button } from "@grifando/ui/components/button";
import { Link, useRouteContext } from "@tanstack/react-router";
import type { FormEvent, KeyboardEvent } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { PenChoice } from "../../components/notebook/pen-choice";
import { PROFICIENCY_BAND_WORDS } from "../../words";
import { AcademyRequestError, isKeyRequired } from "../academy/academy-client";
import { countLabel } from "../progress/series-parts";
import { MissingAIKeyError } from "../settings/ai-key-store";
import { EvaluationRequestError } from "./evaluation-client";
import type { EvaluationClient } from "./evaluation-client";
import { EvaluationNotebook, KindWord } from "./evaluation-notebook";
import { getLastTextKind, saveLastTextKind } from "./text-kinds";

interface WritingDeskProps {
  evaluationClient: EvaluationClient;
  onEvaluationCreated: () => void;
  setupStatus: SetupStatus;
}

type SubmissionStatus =
  | "failure"
  | "idle"
  | "no-english"
  | "pending"
  | "success";

const KIND_OPTIONS = TEXT_KINDS.map((kind) => ({
  label: <KindWord kind={kind} />,
  value: kind,
}));

const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }
};

/** The text box starts as one ruled line and grows with the text, up to half the screen. */
const fitToText = (box: HTMLTextAreaElement | null) => {
  if (box === null) {
    return;
  }
  box.style.height = "auto";
  if (box.scrollHeight > 0) {
    box.style.height = `${box.scrollHeight}px`;
  }
};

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

const JUDGE_KEY_REQUIRED =
  "Para avaliar seu texto, falta uma chave da OpenRouter.";

const RETRY = "Confira a conexão e tente de novo.";

const UNREACHABLE =
  "Não foi possível falar com o servidor. Confira a conexão e tente de novo.";

// The Judge's Evaluation of a practice text stood, but the Trainer could not fold it
// (docs/adr/0024); the Learner sends the text again.
const PRACTICE_NOT_ANALYZED =
  "O treino não pôde ser analisado agora. Tente de novo.";

// The hosted Judge runs on the visitor's OpenRouter key (docs/adr/0035): the browser holds none,
// or the server found none in the request.
const needsJudgeKey = (error: unknown) =>
  error instanceof MissingAIKeyError ||
  (error instanceof EvaluationRequestError &&
    error.code === "AI_JUDGE_KEY_REQUIRED");

const describeEvaluationFailure = (error: unknown) => {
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

/** A failed practice request, in Portuguese: the Academy's routes answer English messages. */
const describePracticeFailure = (error: unknown) => {
  if (isKeyRequired(error)) {
    return JUDGE_KEY_REQUIRED;
  }
  if (error instanceof TypeError) {
    return UNREACHABLE;
  }
  if (error instanceof AcademyRequestError && error.status === 429) {
    return "Muitos pedidos em pouco tempo. Espere um pouco e tente de novo.";
  }
  return "Não foi possível analisar o texto agora. Tente de novo.";
};

/** What the live region says once the notebook holds a new Evaluation. */
const readyAnnouncement = (evaluation: Evaluation) =>
  `Avaliação pronta: nota ${evaluation.score}, faixa ${PROFICIENCY_BAND_WORDS[evaluation.band]}, ${countLabel(evaluation.findings.length, "erro", "erros")} e ${countLabel(evaluation.suggestions.length, "sugestão", "sugestões")}.`;

const actionLabelFor = (status: SubmissionStatus) => {
  if (status === "pending") {
    return "Avaliando…";
  }
  return status === "failure" ? "Tentar de novo" : "Avaliar";
};

const NOTICE =
  "border-pen bg-paper text-ink rounded-r-md border-l-[3px] px-4 py-3 text-sm";
const NOTICE_LINK =
  "text-ink hover:text-pen font-medium underline underline-offset-4";

/** The strip's notices: provider setup, no English, or a failed Evaluation and its key link. */
const StripNotices = ({
  failure,
  keyPage,
  providerNeedsConfiguration,
  status,
}: {
  readonly failure: { readonly message: string; readonly needsKey: boolean };
  // The local server keeps its keys in setup; a hosted visitor's are in settings.
  readonly keyPage: "/settings" | "/setup";
  readonly providerNeedsConfiguration: boolean;
  readonly status: SubmissionStatus;
}) => (
  <div className="mt-3 space-y-2 empty:hidden">
    {providerNeedsConfiguration ? (
      <div className={NOTICE} role="alert">
        <p className="font-semibold">Falta configurar o provedor.</p>
        <Link className={NOTICE_LINK} to="/setup">
          Abrir configuração
        </Link>
      </div>
    ) : null}
    {status === "no-english" ? (
      <div className={NOTICE} id="writing-sample-feedback" role="alert">
        <p className="font-semibold">
          Inclua texto em inglês antes de avaliar.
        </p>
        <p className="text-ink-3 mt-1 text-xs">
          Código, comandos, dados estruturados e texto em outra língua,
          sozinhos, não são avaliados.
        </p>
      </div>
    ) : null}
    {status === "failure" ? (
      <div className={NOTICE} id="writing-sample-feedback" role="alert">
        <p className="font-semibold">
          A avaliação falhou. Seu texto continua aqui.
        </p>
        <p className="text-ink-3 mt-1 text-xs">
          {failure.message}
          {failure.needsKey ? (
            <>
              {" "}
              <Link className={NOTICE_LINK} to={keyPage}>
                Configurar uma chave
              </Link>
            </>
          ) : null}
        </p>
      </div>
    ) : null}
  </div>
);

export const WritingDesk = ({
  evaluationClient,
  onEvaluationCreated,
  setupStatus,
}: WritingDeskProps) => {
  const { academyClient, deployProfile } = useRouteContext({
    from: "__root__",
  });
  const [evaluated, setEvaluated] = useState<{
    readonly evaluation: Evaluation;
    readonly practice: boolean;
  } | null>(null);
  const [status, setStatus] = useState<SubmissionStatus>("idle");
  const [failure, setFailure] = useState({ message: "", needsKey: false });
  const [writingSample, setWritingSample] = useState("");
  const [textKind, setTextKind] = useState<TextKind>(getLastTextKind);
  const [isPractice, setIsPractice] = useState(false);
  const evaluation = evaluated?.evaluation ?? null;
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const leftPageRef = useRef<HTMLElement>(null);
  const submissionInFlightRef = useRef(false);
  const isPending = status === "pending";
  // Only the local server holds the Judge's key; the hosted Judge runs on each visitor's key, which
  // a missing-key notice asks for when it is absent (docs/adr/0035, #248).
  const providerNeedsConfiguration =
    deployProfile === "local" && !setupStatus.configured;

  // Every render may change the text, by typing or from the code; the box follows it.
  useLayoutEffect(() => {
    fitToText(inputRef.current);
  });

  // A new Evaluation takes the focus to the left page, where its text begins; every submission
  // passes through pending, so each success is a new status.
  useEffect(() => {
    if (status === "success") {
      leftPageRef.current?.focus();
    }
  }, [status]);

  const handleTextKindChange = (value: TextKind) => {
    setTextKind(value);
    saveLastTextKind(value);
  };

  const handleWritingSampleChange = (value: string) => {
    setWritingSample(value);
    if (!isPending) {
      setStatus("idle");
    }
  };

  const handleRevise = () => {
    if (evaluated === null) {
      return;
    }
    setWritingSample(evaluated.evaluation.originalText);
    setIsPractice(evaluated.practice);
    // A practice text is stored as other (TK-09); the Learner's own choice waits for the next text.
    if (!evaluated.practice) {
      setTextKind(evaluated.evaluation.textKind);
    }
    setStatus("idle");
    inputRef.current?.focus();
  };

  // A new Evaluation fills the notebook; the strip empties, and the next text is work again.
  const showEvaluation = (shown: Evaluation, practice: boolean) => {
    setEvaluated({ evaluation: shown, practice });
    setWritingSample("");
    setIsPractice(false);
    setStatus("success");
    onEvaluationCreated();
  };

  const showFailure = (message: string, needsKey: boolean) => {
    setFailure({ message, needsKey });
    setStatus("failure");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (
      writingSample.trim().length === 0 ||
      providerNeedsConfiguration ||
      isPending ||
      submissionInFlightRef.current
    ) {
      return;
    }

    submissionInFlightRef.current = true;
    setStatus("pending");

    try {
      if (isPractice) {
        const practiced = await academyClient.writePractice(writingSample);
        submissionInFlightRef.current = false;
        if (practiced.status === "failed") {
          showFailure(PRACTICE_NOT_ANALYZED, false);
          return;
        }
        showEvaluation(practiced.evaluation, true);
        return;
      }
      const result = await evaluationClient.evaluateWriting(
        writingSample,
        textKind
      );
      submissionInFlightRef.current = false;
      if (result.kind === "no-english") {
        setStatus("no-english");
        return;
      }
      showEvaluation(result.evaluation, false);
    } catch (error) {
      submissionInFlightRef.current = false;
      if (isPractice) {
        showFailure(describePracticeFailure(error), isKeyRequired(error));
        return;
      }
      showFailure(describeEvaluationFailure(error), needsJudgeKey(error));
    }
  };

  const feedbackId =
    status === "failure" || status === "no-english"
      ? "writing-sample-feedback"
      : undefined;
  const describedBy = ["writing-sample-privacy", feedbackId]
    .filter(Boolean)
    .join(" ");

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-7">
      <section
        aria-labelledby="new-text-heading"
        className="paper rounded-[10px] px-4 py-3 min-[1100px]:pr-3.5 min-[1100px]:pl-6"
      >
        <form
          aria-busy={isPending}
          className="flex flex-col gap-3 min-[1100px]:flex-row min-[1100px]:items-center min-[1100px]:gap-[18px]"
          onSubmit={handleSubmit}
        >
          <h1 className="eyebrow m-0 whitespace-nowrap" id="new-text-heading">
            Novo texto
          </h1>
          <PenChoice
            className="disabled:opacity-55 min-[1100px]:flex-nowrap"
            disabled={isPending || isPractice}
            label="Tipo de texto"
            name="text-kind"
            onChange={handleTextKindChange}
            options={KIND_OPTIONS}
            value={isPractice ? "other" : textKind}
          />
          <label className="sr-only" htmlFor="writing-sample">
            Texto em inglês
          </label>
          <textarea
            aria-describedby={describedBy}
            aria-invalid={status === "no-english" || undefined}
            className="prose-serif text-ink placeholder:text-ink-3 read-only:text-ink-3 max-h-[50vh] min-h-9 w-full min-w-0 flex-1 resize-none border-0 px-0.5 text-[17px] leading-[35px] outline-none [background:repeating-linear-gradient(to_bottom,transparent_0_34px,var(--ruled-line)_34px_35px)] focus-visible:shadow-[0_2px_0_var(--pen-blue)]"
            id="writing-sample"
            lang="en"
            onChange={(event) =>
              handleWritingSampleChange(event.currentTarget.value)
            }
            onKeyDown={handleComposerKeyDown}
            placeholder={
              evaluation === null
                ? "Cole aqui um texto em inglês…"
                : "Cole aqui o próximo texto em inglês…"
            }
            readOnly={isPending}
            ref={inputRef}
            rows={1}
            spellCheck
            value={writingSample}
          />
          <div className="flex items-baseline gap-2 text-sm whitespace-nowrap">
            <input
              aria-describedby="practice-hint"
              checked={isPractice}
              className="accent-pen size-4 translate-y-0.5"
              disabled={isPending}
              id="practice"
              onChange={(event) => {
                setIsPractice(event.currentTarget.checked);
              }}
              type="checkbox"
            />
            <label className="text-ink-2 cursor-pointer" htmlFor="practice">
              É treino
            </label>
            <span className="text-ink-3 text-[13px]" id="practice-hint">
              não entra no Progresso
            </span>
          </div>
          <Button
            className="bg-ink text-paper h-auto self-start rounded px-5 py-2.5 text-sm font-semibold hover:bg-black min-[1100px]:self-center"
            disabled={
              writingSample.trim().length === 0 ||
              providerNeedsConfiguration ||
              isPending
            }
            type="submit"
          >
            {actionLabelFor(status)}
          </Button>
        </form>
        <div className="text-ink-3 mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs">
          <p id="writing-sample-privacy">
            {`Enquanto você digita, o texto fica aqui. Avaliar envia o texto para ${setupStatus.provider}; a avaliação fica salva em `}
            <code>{setupStatus.dataLocation}</code>.
          </p>
          <span className="whitespace-nowrap">Ctrl/⌘ + Enter</span>
        </div>
      </section>

      <StripNotices
        failure={failure}
        keyPage={deployProfile === "local" ? "/setup" : "/settings"}
        providerNeedsConfiguration={providerNeedsConfiguration}
        status={status}
      />

      <output aria-live="polite" className="sr-only">
        {isPending ? "Avaliando…" : null}
        {status === "success" && evaluated !== null
          ? readyAnnouncement(evaluated.evaluation)
          : null}
      </output>

      <EvaluationNotebook
        className="mt-4"
        evaluation={evaluation}
        idPrefix="desk"
        practice={evaluated?.practice === true}
        leftPageAction={
          evaluation === null ? null : (
            <button
              className="text-ink-2 hover:text-ink focus-visible:outline-pen-blue mt-6 cursor-pointer self-start text-[13px] font-semibold underline underline-offset-4 focus-visible:outline-2"
              onClick={handleRevise}
              type="button"
            >
              Revisar este texto
            </button>
          )
        }
        leftPageRef={leftPageRef}
        rightPageAction={
          evaluation === null ? null : (
            <Link
              className="text-ink-2 hover:text-ink focus-visible:outline-pen-blue mt-5 inline-flex text-[13px] font-medium underline underline-offset-4 focus-visible:outline-2"
              params={{ evaluationId: evaluation.id }}
              to="/evaluations/$evaluationId"
            >
              Abrir avaliação
            </Link>
          )
        }
      />
    </main>
  );
};
