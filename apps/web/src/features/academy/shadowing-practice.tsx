// Repetir em voz alta (docs/adr/0063, #500): each corrected sentence with Ouvir, Devagar and Gravar,
// then the Learner's own voice to compare. Everything is a native control, so the keyboard alone is
// enough.
import { Link } from "@tanstack/react-router";

import { BUTTON, SECONDARY_BUTTON } from "../../components/notebook/buttons";
import { silence, useLocalVoice } from "../speech/use-local-voice";
import { canRecordVoice, useVoiceRecorder } from "../speech/use-voice-recorder";
import type { VoiceRecording } from "../speech/use-voice-recorder";

const NOTE = "border-pen text-ink border-l-[3px] pl-4 text-sm";

const VoiceResult = ({
  number,
  recording,
}: {
  readonly number: number;
  readonly recording: VoiceRecording;
}) => {
  if (recording.kind === "failed") {
    return (
      <p className="text-pen text-sm" role="alert">
        Não deu para gravar. Veja se há um microfone e se o navegador liberou o
        uso dele.
      </p>
    );
  }
  return recording.kind === "recorded" ? (
    <audio
      aria-label={`Sua voz na frase ${number}`}
      className="w-full max-w-md"
      controls
      src={recording.url}
    >
      <track kind="captions" />
    </audio>
  ) : null;
};

const Sentences = ({
  sentences,
}: {
  readonly sentences: readonly string[];
}) => {
  const { hasVoice, speak } = useLocalVoice();
  const { recording, start, stop } = useVoiceRecorder();
  const canRecord = canRecordVoice();
  const isRecording = recording.kind === "recording";

  return (
    <div className="space-y-6">
      {hasVoice ? null : (
        <p className={NOTE} role="note">
          Este navegador não tem uma voz em inglês instalada no computador, e o
          Grifando não manda seus textos para uma voz de fora. Instale uma voz
          em inglês no sistema para ouvir as frases.
        </p>
      )}
      {canRecord ? null : (
        <p className={NOTE} role="note">
          Este navegador não grava sua voz aqui. Repita em voz alta mesmo assim.
        </p>
      )}
      <ol aria-label="Frases para repetir" className="m-0 list-none p-0">
        {sentences.map((sentence, index) => {
          const number = index + 1;
          const mine =
            recording.kind !== "idle" && recording.key === sentence
              ? recording
              : null;
          return (
            <li className="border-rule space-y-3 border-b py-5" key={sentence}>
              <p className="prose-serif text-ink m-0 text-[19px]" lang="en">
                {sentence}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  aria-label={`Ouvir a frase ${number}`}
                  className={SECONDARY_BUTTON}
                  disabled={!hasVoice || isRecording}
                  onClick={() => {
                    speak(sentence, false);
                  }}
                  type="button"
                >
                  Ouvir
                </button>
                <button
                  aria-label={`Ouvir devagar a frase ${number}`}
                  className={SECONDARY_BUTTON}
                  disabled={!hasVoice || isRecording}
                  onClick={() => {
                    speak(sentence, true);
                  }}
                  type="button"
                >
                  Devagar
                </button>
                {canRecord ? (
                  <button
                    aria-label={
                      mine?.kind === "recording"
                        ? `Parar a gravação da frase ${number}`
                        : `Gravar sua voz na frase ${number}`
                    }
                    className={SECONDARY_BUTTON}
                    disabled={isRecording && mine === null}
                    onClick={() => {
                      if (mine?.kind === "recording") {
                        stop();
                        return;
                      }
                      silence();
                      void start(sentence);
                    }}
                    type="button"
                  >
                    {mine?.kind === "recording" ? "Parar" : "Gravar"}
                  </button>
                ) : null}
              </div>
              {mine === null ? null : (
                <VoiceResult number={number} recording={mine} />
              )}
            </li>
          );
        })}
      </ol>
      <p className="text-ink-3 text-[13px]">
        Sua voz fica só nesta página: some quando você grava outra ou sai daqui.
      </p>
    </div>
  );
};

export const ShadowingPractice = ({
  sentences,
}: {
  readonly sentences: readonly string[];
}) =>
  sentences.length === 0 ? (
    <div>
      <p className="text-ink-2 text-sm">
        Ainda não há frases corrigidas para repetir. Elas saem dos textos que
        você avalia.
      </p>
      <Link className={`${BUTTON} mt-4`} to="/">
        Escrever um texto
      </Link>
    </div>
  ) : (
    <Sentences sentences={sentences} />
  );
