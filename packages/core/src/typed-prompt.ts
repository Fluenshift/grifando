// What a coding agent's hook sends as a Captured Prompt (docs/adr/0056, docs/adr/0057): the text
// the Learner typed, without the slash commands, shell and memory lines no Learner writes as
// English prose, and long enough to read as a sentence. Isomorphic.

/** The prompt's text as it joins the list, or nothing when it is not one. */
export const typedPromptText = (_text: string): string | undefined => undefined;
