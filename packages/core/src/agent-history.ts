// One entry of a coding agent's own history as a Captured Prompt (docs/adr/0056): what the
// Learner typed, without slash commands, shell or memory lines, pasted text or images. Claude
// Code writes `{ display, timestamp }` with the time in milliseconds, a placeholder where a long
// text or an image was pasted, and since 2026-12-03 a short paste inside `display` that
// `inlinePastes` lists; Antigravity CLI writes the same shape without marking pastes; Codex writes
// `{ text, ts }` with the time in seconds. Isomorphic.
import type { CaptureAgent } from "@grifando/contract";
import { Option, Schema } from "effect";

export interface TypedPrompt {
  readonly text: string;
  readonly writtenAt: Date;
}

const ClaudeCodeEntry = Schema.Struct({
  display: Schema.String,
  inlinePastes: Schema.optionalKey(
    Schema.Array(Schema.Struct({ content: Schema.String }))
  ),
  timestamp: Schema.Finite,
});

const CodexEntry = Schema.Struct({ text: Schema.String, ts: Schema.Finite });

const decodeClaudeCode = Schema.decodeUnknownOption(ClaudeCodeEntry);
const decodeCodex = Schema.decodeUnknownOption(CodexEntry);

// A pasted text or image and the spaces around it, which Claude Code's history holds as typed.
const PLACEHOLDER =
  /[ \t]*\[(?:Pasted text #\d+(?: \+\d+ lines)?|Image #\d+)\][ \t]*/gu;
const WORD = /[A-Za-zÀ-ÿ']+/gu;
// A slash command, a shell line or a memory line, which no Learner writes as English prose.
const COMMAND_STARTS: ReadonlySet<string> = new Set(["/", "!", "#"]);
const LEAST_WORDS = 3;
// Postgres refuses this character in text, so a prompt never carries it.
const NUL = String.fromCodePoint(0);

const parsed = (line: string): unknown => {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
};

const entryOf = (
  agent: CaptureAgent,
  line: string
): Option.Option<{
  readonly pasted: readonly string[];
  readonly typed: string;
  readonly writtenAt: Date;
}> => {
  const value = parsed(line);
  return agent === "codex"
    ? Option.map(decodeCodex(value), ({ text, ts }) => ({
        pasted: [],
        typed: text,
        writtenAt: new Date(ts * 1000),
      }))
    : Option.map(
        decodeClaudeCode(value),
        ({ display, inlinePastes = [], timestamp }) => ({
          pasted: inlinePastes.map(({ content }) => content),
          typed: display,
          writtenAt: new Date(timestamp),
        })
      );
};

// `text` without one paste kept inline, the spaces on its two sides closed up to one.
const withoutPaste = (text: string, pasted: string): string => {
  const at = text.indexOf(pasted);
  if (pasted === "" || at === -1) {
    return text;
  }
  const before = text.slice(0, at).replace(/[ \t]+$/u, "");
  const after = text.slice(at + pasted.length).replace(/^[ \t]+/u, "");
  return `${before} ${after}`;
};

/** The prompt one line of `agent`'s history holds, or nothing when it holds no typed prompt. */
export const typedPromptOf = (
  agent: CaptureAgent,
  line: string
): TypedPrompt | undefined => {
  const entry = Option.getOrUndefined(entryOf(agent, line));
  if (entry === undefined || Number.isNaN(entry.writtenAt.getTime())) {
    return undefined;
  }
  const typed = entry.typed.trim();
  if (typed === "" || COMMAND_STARTS.has(typed.charAt(0))) {
    return undefined;
  }
  let unpasted = typed;
  for (const pasted of entry.pasted) {
    unpasted = withoutPaste(unpasted, pasted);
  }
  const text = unpasted.replaceAll(PLACEHOLDER, " ").replaceAll(NUL, "").trim();
  if ([...text.matchAll(WORD)].length < LEAST_WORDS) {
    return undefined;
  }
  return { text, writtenAt: entry.writtenAt };
};
