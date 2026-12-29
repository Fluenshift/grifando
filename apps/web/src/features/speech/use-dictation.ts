// One recording at a time, up to a limit, turned into text on the machine (docs/adr/0063, #499).
import { useEffect, useRef, useState } from "react";

import {
  createLocalRecognition,
  installLocal,
  localSupport,
} from "./local-recognition";
import type { Recognition, RecognitionEvent } from "./local-recognition";

export const RECORDING_SECONDS = 60;

export type DictationState =
  | { readonly kind: "checking" }
  | { readonly kind: "downloadable"; readonly failed: boolean }
  | { readonly kind: "downloading" }
  | { readonly error: string | null; readonly kind: "ready" }
  | {
      /** What the browser is still making out. */
      readonly draft: string;
      readonly kind: "recording";
      readonly secondsLeft: number;
    }
  | { readonly kind: "unsupported" };

const ERRORS: ReadonlyMap<string, string> = new Map([
  ["audio-capture", "Nenhum microfone encontrado. Conecte um e tente de novo."],
  ["no-speech", "Não ouvi nada. Fale mais perto do microfone."],
  [
    "not-allowed",
    "O navegador não liberou o microfone. Libere nas permissões do site e tente de novo.",
  ],
]);
const GENERIC_ERROR = "A gravação parou. O que já foi escrito continua aqui.";

// What an event adds: the passages now final, and the one still changing.
const read = ({ resultIndex, results }: RecognitionEvent) => {
  const heard = [...results].slice(resultIndex);
  const textOf = (final: boolean) =>
    heard
      .filter(({ isFinal }) => isFinal === final)
      .map((result) => result[0]?.transcript.trim() ?? "")
      .filter((part) => part.length > 0)
      .join(" ");
  return { draft: textOf(false), final: textOf(true) };
};

/** `onText` receives each passage once it is final. */
export const useDictation = (onText: (text: string) => void) => {
  const [state, setState] = useState<DictationState>({ kind: "checking" });
  const recognitionRef = useRef<Recognition | null>(null);

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      const support = await localSupport();
      if (cancelled) {
        return;
      }
      if (support === "ready") {
        setState({ error: null, kind: "ready" });
        return;
      }
      setState(
        support === "downloadable"
          ? { failed: false, kind: "downloadable" }
          : { kind: "unsupported" }
      );
    };
    void check();
    return () => {
      cancelled = true;
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  const isRecording = state.kind === "recording";
  useEffect(() => {
    if (!isRecording) {
      return;
    }
    const started = Date.now();
    const timer = setInterval(() => {
      const secondsLeft =
        RECORDING_SECONDS - Math.floor((Date.now() - started) / 1000);
      if (secondsLeft <= 0) {
        recognitionRef.current?.stop();
      }
      setState((current) =>
        current.kind === "recording"
          ? { ...current, secondsLeft: Math.max(0, secondsLeft) }
          : current
      );
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [isRecording]);

  const handleDownload = async () => {
    setState({ kind: "downloading" });
    setState(
      (await installLocal())
        ? { error: null, kind: "ready" }
        : { failed: true, kind: "downloadable" }
    );
  };

  const handleStart = () => {
    const recognition = createLocalRecognition();
    if (recognition === null) {
      setState({ kind: "unsupported" });
      return;
    }
    let error: string | null = null;
    recognition.addEventListener("result", (event) => {
      const { draft, final } = read(event);
      if (final.length > 0) {
        onText(final);
      }
      setState((current) =>
        current.kind === "recording" ? { ...current, draft } : current
      );
    });
    recognition.addEventListener("error", (event) => {
      error = ERRORS.get(event.error) ?? GENERIC_ERROR;
    });
    // It ends by itself after a silence, on an error, and after `stop`.
    recognition.addEventListener("end", () => {
      recognitionRef.current = null;
      setState({ error, kind: "ready" });
    });
    recognitionRef.current = recognition;
    setState({
      draft: "",
      kind: "recording",
      secondsLeft: RECORDING_SECONDS,
    });
    recognition.start();
  };

  const handleStop = () => {
    recognitionRef.current?.stop();
  };

  return {
    handleDownload,
    handleStart,
    handleStop,
    state,
  };
};
