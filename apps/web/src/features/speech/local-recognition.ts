// Speech recognition that runs on the Learner's own machine (docs/adr/0063). By default a browser
// may send the audio to its maker's servers, so only the Web Speech API's `processLocally` mode is
// used, and a browser without it counts as having no recognition at all.
// https://developer.mozilla.org/docs/Web/API/SpeechRecognition/processLocally

const LANGUAGE = "en-US";
const LOCAL = { langs: [LANGUAGE], processLocally: true } as const;

interface RecognitionResult {
  readonly [index: number]: { readonly transcript: string } | undefined;
  readonly isFinal: boolean;
}

export interface RecognitionEvent {
  readonly resultIndex: number;
  readonly results: Iterable<RecognitionResult>;
}

interface RecognitionEvents {
  readonly end: unknown;
  readonly error: { readonly error: string };
  readonly result: RecognitionEvent;
}

/** The part of the browser's SpeechRecognition this app uses. */
export interface Recognition {
  abort: () => void;
  addEventListener: <Type extends keyof RecognitionEvents>(
    type: Type,
    listener: (event: RecognitionEvents[Type]) => void
  ) => void;
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  processLocally: boolean;
  start: () => void;
  stop: () => void;
}

export interface RecognitionConstructor {
  readonly available: (options: typeof LOCAL) => Promise<string>;
  readonly install: (options: typeof LOCAL) => Promise<boolean>;
  new (): Recognition;
}

declare global {
  // The DOM library of TypeScript does not declare the on-device methods yet.
  var SpeechRecognition: RecognitionConstructor | undefined;
}

const localConstructor = () => {
  const Constructor = globalThis.SpeechRecognition;
  return Constructor !== undefined &&
    "available" in Constructor &&
    "install" in Constructor
    ? Constructor
    : null;
};

export type LocalSupport = "downloadable" | "ready" | "unsupported";

/** Whether this browser recognizes English on the machine, now or after a download. */
export const localSupport = async (): Promise<LocalSupport> => {
  try {
    const status = await localConstructor()?.available(LOCAL);
    if (status === "available") {
      return "ready";
    }
    return status === "downloadable" || status === "downloading"
      ? "downloadable"
      : "unsupported";
  } catch {
    return "unsupported";
  }
};

/** Downloads the browser's English pack; false when the browser did not. */
export const installLocal = async (): Promise<boolean> => {
  try {
    return (await localConstructor()?.install(LOCAL)) === true;
  } catch {
    return false;
  }
};

/** A recognition of English that never leaves the machine. */
export const createLocalRecognition = (): Recognition | null => {
  const Constructor = localConstructor();
  if (Constructor === null) {
    return null;
  }
  const recognition = new Constructor();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = LANGUAGE;
  recognition.processLocally = true;
  return recognition;
};
