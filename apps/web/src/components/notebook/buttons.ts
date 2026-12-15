// The notebook's buttons (docs/adr/0054): the ink button for a page's main action, the same with
// its disabled look for a form's submit, the outlined one for a second action, and the red pen's
// one for an action that cannot be undone. The screens and
// the shell's error page share them (#446).
export const BUTTON =
  "bg-ink text-paper hover:bg-black focus-visible:outline-pen-blue inline-flex rounded px-5 py-2.5 text-sm font-semibold no-underline focus-visible:outline-2 focus-visible:outline-offset-2";

export const SUBMIT_BUTTON = `${BUTTON} cursor-pointer items-center gap-2 disabled:cursor-not-allowed disabled:opacity-55`;

export const SECONDARY_BUTTON =
  "border-ink-3/60 text-ink hover:border-ink focus-visible:outline-pen-blue inline-flex cursor-pointer items-center gap-2 rounded border bg-transparent px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-45";

// The red pen's button, for the one action that cannot be undone: deleting the Learner's data.
export const PEN_BUTTON =
  "bg-pen text-paper hover:bg-ink focus-visible:outline-pen-blue inline-flex cursor-pointer items-center rounded px-5 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-55";
