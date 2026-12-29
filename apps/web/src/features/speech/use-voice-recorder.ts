// The Learner's voice repeating a sentence (docs/adr/0063): one recording at a time, kept in memory
// until the next one or until the page closes, and sent nowhere.
import { useEffect, useRef, useState } from "react";

export type VoiceRecording =
  | { readonly kind: "idle" }
  | { readonly key: string; readonly kind: "failed" }
  | { readonly key: string; readonly kind: "recorded"; readonly url: string }
  | { readonly key: string; readonly kind: "recording" };

export const canRecordVoice = () =>
  "MediaRecorder" in globalThis && "mediaDevices" in navigator;

const release = (stream: MediaStream) => {
  for (const track of stream.getTracks()) {
    track.stop();
  }
};

/** `key` names the sentence a recording is of. */
export const useVoiceRecorder = () => {
  const [recording, setRecording] = useState<VoiceRecording>({ kind: "idle" });
  const recorderRef = useRef<MediaRecorder | null>(null);
  const mountedRef = useRef(true);
  const url = recording.kind === "recorded" ? recording.url : null;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      recorderRef.current?.stop();
    };
  }, []);

  useEffect(
    () => () => {
      if (url !== null) {
        URL.revokeObjectURL(url);
      }
    },
    [url]
  );

  const start = async (key: string) => {
    setRecording({ key, kind: "recording" });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        release(stream);
        return;
      }
      const recorder = new MediaRecorder(stream);
      const parts: Blob[] = [];
      recorder.addEventListener("dataavailable", (event) => {
        parts.push(event.data);
      });
      recorder.addEventListener("stop", () => {
        release(stream);
        recorderRef.current = null;
        if (mountedRef.current) {
          setRecording({
            key,
            kind: "recorded",
            url: URL.createObjectURL(
              new Blob(parts, { type: recorder.mimeType })
            ),
          });
        }
      });
      recorderRef.current = recorder;
      recorder.start();
    } catch {
      setRecording({ key, kind: "failed" });
    }
  };

  const stop = () => {
    recorderRef.current?.stop();
  };

  return { recording, start, stop };
};
