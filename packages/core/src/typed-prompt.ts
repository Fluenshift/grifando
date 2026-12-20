// What a coding agent's hook sends as a Captured Prompt (docs/adr/0056, docs/adr/0057): the text
// the Learner typed, without the slash commands, shell and memory lines no Learner writes as
// English prose, without the placeholders an agent may leave where text or an image was pasted,
// and long enough to read as a sentence. Isomorphic.

// A pasted text or image and the spaces around it, as Claude Code writes them.
const PLACEHOLDER =
  /[ \t]*\[(?:Pasted text #\d+(?: \+\d+ lines)?|Image #\d+)\][ \t]*/gu;
const WORD = /[A-Za-zÀ-ÿ']+/gu;
// A slash command, a shell line or a memory line.
const COMMAND_STARTS: ReadonlySet<string> = new Set(["/", "!", "#"]);
// A message the agent's harness inserts in the conversation, such as Claude Code's
// <task-notification> or <system-reminder>, for which it runs the prompt hook too (#465). Its
// tag's name holds a hyphen, and no standard HTML element's does, so a prompt that starts with
// <div> stays (#503).
const HARNESS_TAG = /^<[a-z]+(?:-[a-z]+)+>/u;
const LEAST_WORDS = 3;
// Postgres refuses this character in text, so a prompt never carries it.
const NUL = String.fromCodePoint(0);

/** The prompt's text as it joins the list, or nothing when it is not one. */
export const typedPromptText = (text: string): string | undefined => {
  const typed = text.trim();
  if (
    typed === "" ||
    COMMAND_STARTS.has(typed.charAt(0)) ||
    HARNESS_TAG.test(typed)
  ) {
    return undefined;
  }
  const kept = typed.replaceAll(PLACEHOLDER, " ").replaceAll(NUL, "").trim();
  return [...kept.matchAll(WORD)].length < LEAST_WORDS ? undefined : kept;
};
