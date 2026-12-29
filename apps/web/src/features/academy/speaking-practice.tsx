// Falar (docs/adr/0063, #499): the Learner speaks for up to a minute, the browser writes it down on
// the machine, the Learner fixes the transcript, and only then it goes to practice writing as any
// other text. The recording itself is never kept.
import type { SampleLimits } from "@grifando/contract";
import { useRouteContext } from "@tanstack/react-router";
import { useState } from "react";

import { KeyNotice } from "../../components/key-notice";
import {
  SECONDARY_BUTTON,
  SUBMIT_BUTTON,
} from "../../components/notebook/buttons";
import { useDictation } from "../speech/use-dictation";
import type { DictationState } from "../speech/use-dictation";
import { BusyStatus, ButtonSpinner, WRITING_STEPS } from "./busy-status";
import { PracticeEvaluation } from "./practice-evaluation";
import { submitState } from "./practice-writing";
import type { ViewState } from "./practice-writing";
import { WritingSheet } from "./writing-sheet";

const Recorder = ({
  disabled,
  hasText,
  onDownload,
  onStart,
  onStop,
  state,
}: {
  readonly disabled: boolean;
  readonly hasText: boolean;
  readonly onDownload: () => void;
  readonly onStart: () => void;
  readonly onStop: () => void;
  readonly state: DictationState;
}) => {
  if (state.kind === "checking") {
    return (
      <p aria-live="polite" className="text-ink-3 text-sm">
        Vendo se o navegador entende fala…
      </p>
    );
  }
  if (state.kind === "unsupported") {
    return (
      <p
        className="border-pen text-ink border-l-[3px] pl-4 text-sm"
        role="note"
      >
        Este navegador não transcreve fala no seu computador, e o Grifando não
        manda sua voz para outro lugar. Use o Chrome ou o Edge atualizados num
        computador, ou escreva abaixo o que você diria.
      </p>
    );
  }
  if (state.kind === "downloadable" || state.kind === "downloading") {
    const busy = state.kind === "downloading";
    return (
      <div className="space-y-3">
        <p className="text-ink-2 max-w-[60ch] text-sm">
          Falta baixar o pacote de inglês do navegador, uma vez só. Com ele, sua
          voz é transcrita aqui, sem sair do computador.
        </p>
        <button
          className={SECONDARY_BUTTON}
          disabled={busy}
          onClick={onDownload}
          type="button"
        >
          {busy ? (
            <>
              <ButtonSpinner /> Baixando…
            </>
          ) : (
            "Baixar o pacote de inglês"
          )}
        </button>
        {state.kind === "downloadable" && state.failed ? (
          <p className="text-pen text-sm" role="alert">
            O navegador não conseguiu baixar o pacote. Tente de novo ou escreva
            abaixo o que você diria.
          </p>
        ) : null}
      </div>
    );
  }
  if (state.kind === "recording") {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-4">
          <button className={SUBMIT_BUTTON} onClick={onStop} type="button">
            Parar
          </button>
          <span className="text-pen text-sm font-semibold tabular-nums">
            {`Gravando · faltam ${state.secondsLeft} s`}
          </span>
        </div>
        <p
          className="prose-serif text-ink-3 min-h-7 text-[17px] italic"
          lang="en"
        >
          {state.draft}
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <button
        className={hasText ? SECONDARY_BUTTON : SUBMIT_BUTTON}
        disabled={disabled}
        onClick={onStart}
        type="button"
      >
        {hasText ? "Gravar mais" : "Gravar"}
      </button>
      {state.error === null ? null : (
        <p className="text-pen text-sm" role="alert">
          {state.error}
        </p>
      )}
    </div>
  );
};

export const SpeakingPractice = ({
  sampleLimits,
}: {
  readonly sampleLimits: SampleLimits;
}) => {
  const { academyClient } = useRouteContext({ from: "__root__" });
  const [text, setText] = useState("");
  const [view, setView] = useState<ViewState>({ kind: "editing" });
  const dictation = useDictation((heard) => {
    setText((current) =>
      current.trim().length === 0 ? heard : `${current.trimEnd()} ${heard}`
    );
  });

  const handleSubmit = async () => {
    setView({ kind: "submitting" });
    setView(await submitState(academyClient.writePractice(text)));
  };

  if (view.kind === "result") {
    return (
      <div className="space-y-5">
        <p className="eyebrow">Texto falado</p>
        <PracticeEvaluation
          evaluation={view.evaluation}
          naturalVersion={view.naturalVersion}
          occurrences={view.occurrences}
          onWriteAnother={() => {
            setText("");
            setView({ kind: "editing" });
          }}
        />
      </div>
    );
  }

  const isSubmitting = view.kind === "submitting";
  const isRecording = dictation.state.kind === "recording";

  return (
    <div className="space-y-6">
      <Recorder
        disabled={isSubmitting}
        hasText={text.trim().length > 0}
        onDownload={() => {
          void dictation.handleDownload();
        }}
        onStart={dictation.handleStart}
        onStop={dictation.handleStop}
        state={dictation.state}
      />
      <div>
        <WritingSheet
          disabled={isSubmitting}
          label="O que você disse"
          maxLength={sampleLimits.sampleMaxCharacters}
          minHeight="min-h-[175px]"
          onChange={setText}
          placeholder="Today I worked on…"
          value={text}
        />
        <p className="text-ink-3 mt-2 max-w-[60ch] text-[13px]">
          Confira antes de avaliar: o navegador pode ter ouvido errado e quase
          não põe pontuação. Conserte o que ele errou e deixe os seus erros.
        </p>
      </div>
      {view.kind === "editing" && view.keyRequired === true ? (
        <KeyNotice purpose="corrections" />
      ) : null}
      {view.kind === "editing" && view.errorMessage !== undefined ? (
        <p className="text-pen m-0 text-sm" role="alert">
          {view.errorMessage}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-4">
        <button
          className={SUBMIT_BUTTON}
          disabled={isSubmitting || isRecording || text.trim().length === 0}
          onClick={() => {
            void handleSubmit();
          }}
          type="button"
        >
          {isSubmitting ? (
            <>
              <ButtonSpinner /> Avaliando…
            </>
          ) : (
            "Avaliar"
          )}
        </button>
        {isSubmitting ? <BusyStatus steps={WRITING_STEPS} /> : null}
      </div>
    </div>
  );
};
