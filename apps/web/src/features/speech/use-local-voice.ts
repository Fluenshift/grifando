// An English voice of the Learner's own machine (docs/adr/0063): a voice whose `localService` is
// false is a remote service that would receive the text.
import { useEffect, useState } from "react";

const SLOW_RATE = 0.6;

const synthesis = () =>
  "speechSynthesis" in globalThis ? globalThis.speechSynthesis : null;

/** Stops what is being read. */
export const silence = () => {
  synthesis()?.cancel();
};

const findVoice = () => {
  const local = (synthesis()?.getVoices() ?? []).filter(
    ({ lang, localService }) => localService && /^en\b/iu.test(lang)
  );
  return (
    local.find(({ lang }) => /^en[-_]us$/iu.test(lang)) ?? local[0] ?? null
  );
};

/** `voice` is null until the browser lists one, and stays so where there is none. */
export const useLocalVoice = () => {
  const [voice, setVoice] = useState(findVoice);

  useEffect(() => {
    const speech = synthesis();
    if (speech === null) {
      return;
    }
    // Browsers list their voices late, and say so with this event.
    const update = () => {
      setVoice(findVoice());
    };
    speech.addEventListener("voiceschanged", update);
    return () => {
      speech.removeEventListener("voiceschanged", update);
      speech.cancel();
    };
  }, []);

  const speak = (text: string, slow: boolean) => {
    const speech = synthesis();
    if (speech === null || voice === null) {
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = slow ? SLOW_RATE : 1;
    speech.cancel();
    speech.speak(utterance);
  };

  return { hasVoice: voice !== null, speak };
};
