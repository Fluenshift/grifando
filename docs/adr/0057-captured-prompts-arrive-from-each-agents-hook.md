# 0057. Captured Prompts arrive from each agent's hook as they are typed

- Status: Accepted on 2026-12-14 by the session (ADR 0020), in #458. Jhefferson set the
  direction the same evening, after seeing ADR 0056's import: the prompt typed now, through a
  hook, the way WakaTime's plugins report to a local program.
- Supersedes ADR 0056, decisions 1, 2 and 7: the import from the agents' histories, its rules for
  history entries, and the later ways in. Its decisions 3 to 6 stand: the waiting list, no model
  before the Learner evaluates a prompt, the language tag, the routes and G7.

## Context

- ADR 0056 imported Captured Prompts from the agents' own histories. Seeing it, Jhefferson said
  past prompts do not matter: the focus is what is typed now, handed by a hook (or a proxy) to the
  Grifando the Learner runs, as WakaTime's editor plugins hand events to `wakatime-cli`. Grifando
  is meant to stay open source and may run only on the Learner's machine, like a desktop
  application. A browser extension for the web chats comes later.
- Claude Code and Codex run a command on each prompt (`UserPromptSubmit`) with the prompt, the
  session and the working directory on stdin. Claude Code adds the command's stdout to the prompt
  and blocks the prompt on exit code 2, so a capture hook prints nothing and always exits 0.
- A proxy in front of the providers' APIs would see every request, but it carries the Learner's
  keys and the providers' streams, and a fault there breaks the agent.

## Decision

1. Each agent's hook sends each prompt, as it is typed, to `POST /api/captured-prompts` of the
   Grifando the Learner runs: the `local` profile, in Docker or not, at a URL the Learner sets.
   #459 builds the hook and its installer.
2. The server keeps a prompt when it reads as typed (no slash command, shell or memory line, at
   least three words, without paste placeholders or NUL characters), fits a Writing Sample's
   caps, is not in Portuguese by ADR 0056's language tag (#462: Jhefferson asked that Grifando
   set Portuguese prompts aside by itself), and holds no credential by the shapes credentials take
   (#469: the data policy stores none, so the hook does not queue such a prompt either), once per
   text: a text held or set aside before is not kept again. It answers whether the prompt joined
   the list.
3. The hook stamps when the prompt was typed, which a prompt held while Grifando was not running
   carries with it. A missing or impossible time, or one later than the arrival, reads as the
   arrival.
4. The history import ends: no history is read, and `CLAUDE_CODE_HISTORY`, `CODEX_HISTORY` and
   `ANTIGRAVITY_HISTORY` go.
5. The `hosted` profile receives nothing until a Learner identity exists (HR-01).

## Consequences

- A hook sees the prompt as the agent submits it: pasted text arrives inside it unless the agent
  leaves a placeholder. Protected Technical Content keeps code and logs out of an Evaluation; text
  an AI wrote and the Learner pasted is the open question of #453.
- The local profile's boundary refuses foreign hosts and origins (G6), so a web page cannot post
  prompts into it; the hook, a local program that sends no `Origin`, can.
- The prompt travels in the request's body, never in its URL (G7).

## Alternatives

- Keep the history import beside the hook: past prompts are not wanted, and two ways in for one
  agent would bring each prompt twice.
- A proxy in front of the providers' APIs: it would reach agents without hooks, at the cost of the
  keys, the streams and the agent's reliability.
- The hosted service as the hook's target: it needs a Learner identity, and every prompt would
  leave the machine before the Learner chooses one.
