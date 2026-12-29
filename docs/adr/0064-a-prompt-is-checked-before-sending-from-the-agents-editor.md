# 0064. A prompt is checked before sending from the agent's external editor

- Status: Accepted on 2026-12-29 by Levy (`levyrodrigues23`, an owner), for #498.
- Builds on ADR 0057 (the capture hook), ADR 0058 (the `grifando` command), ADR 0059 (the hook
  never blocks a prompt) and ADR 0061 (corrected versions only on the Academy's screens).

## Context

- #498 asks for an opt-in correction of a prompt before it is sent, by a shortcut, with Findings
  only, that never holds back or changes the prompt.
- The hook cannot do it: it runs once the prompt is submitted, and it must not make the agent wait.
- Coding agents open the prompt being typed in an external editor and wait for it. Codex takes the
  command from `VISUAL`, then `EDITOR`, arguments included, and drops the edit when it exits with an
  error (`codex-rs/tui/src/external_editor.rs`). Claude Code opens the "default text editor" on
  `Ctrl+G` (<https://code.claude.com/docs/en/interactive-mode>); that page does not say which
  variable names it.

## Decision

1. `grifando check [--url URL] FILE` evaluates the text of FILE as a Writing Sample of kind prompt,
   prints its Findings, waits for Enter and exits 0. It never writes FILE.
2. The Learner opts in by naming it as the agent's editor. Nothing installs or suggests it.
3. It sends nothing when the prompt holds a credential, is in Portuguese or is empty. When Grifando
   does not answer, it says so and the prompt is as it was.

## Consequences

- The check is an Evaluation as any other: it costs one Judge call, and joins History and Progress.
- The hook still captures the prompt once sent, so one checked and sent unchanged also waits on
  Coletados, where evaluating it would count it twice.
- While it is the agent's editor, the shortcut no longer opens the Learner's own one.
- Claude Code can put its last answer, commented out, above the prompt in the editor. With that
  option on, the check would read the answer too, so it must be off.

## Alternatives

- Checking in the hook: it would hold back every prompt while the Judge runs.
- Writing the Findings into the file: they would be sent with the prompt.
