# 0063. Speech practice runs in the browser, and no audio leaves the machine

- Status: Accepted on 2026-12-29 by Levy (`levyrodrigues23`, an owner), for #499 and #500.
  Jhefferson leads Grifando's product decisions and Treino is his lane, so he may overturn it.
- Amends the out-of-scope list of `docs/product/REQUIREMENTS.md`: voice and speech recognition come
  in, within the limits below. Pronunciation scoring stays out.
- Builds on ADR 0013 (no telemetry) and ADR 0026 (practice writing).

## Context

- #499 asks for one minute of speech, transcribed in the browser and evaluated as text. #500 asks
  for the Learner's corrected sentences read aloud, to repeat. Both ask that no audio leaves the
  machine and that no paid service runs.
- The Web Speech API does not promise that by default: a browser may send the audio to its maker's
  servers. It has a mode that does, `processLocally`, which recognizes on the machine once the
  browser has downloaded a language pack
  (<https://developer.mozilla.org/docs/Web/API/SpeechRecognition/processLocally>).
- Speech synthesis has the same split: a voice whose `localService` is false is a remote service,
  and the text goes to it
  (<https://developer.mozilla.org/docs/Web/API/SpeechSynthesisVoice/localService>).

## Decision

1. **Recognition is on the machine or absent.** Only `processLocally` is used. A browser without it
   gets a message that says why and a sheet to type on, never the remote mode.
2. **The Learner starts the download.** The language pack is the browser's and is large, so a
   button asks for it.
3. **The transcript is text like any other.** The Learner fixes it before Avaliar, and only then it
   goes to practice writing (ADR 0026). No route, table or prompt is new.
4. **Voices are the machine's.** Only a voice with `localService` reads the sentences.
5. **Recordings are never kept.** The recording for dictation is the browser's and is gone when it
   ends; the one of the Learner repeating a sentence lives in memory until the next one or until the
   page closes.
6. **The hosted profile lets its own pages ask for the microphone**: `microphone=(self)` in the
   Permissions Policy, in place of none. Its Content Security Policy gains `media-src 'self' blob:`,
   to play the Learner's voice back from memory.

## Consequences

- Speaking works in recent desktop Chrome and Edge. Firefox, Safari and phones without the
  on-device mode get the message. That is the cost of decision 1.
- The Judge sees no mark that a text was spoken. The result screen says so; the stored Evaluation
  does not, since that would need a column nothing else reads.
- Recognizers tend to leave out punctuation and may correct or invent words. The screen asks the
  Learner to check, and the text stays out of Progress as all practice does (ADR 0030).

## Alternatives

- **The browser's default recognition.** Works in more browsers, but the audio may leave the machine.
- **A model in the page (Whisper in WebAssembly).** On the machine too, but a download of tens of
  megabytes served by Grifando, a new dependency and a wider Content Security Policy.
