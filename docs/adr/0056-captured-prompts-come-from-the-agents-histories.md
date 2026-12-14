# 0056. Captured Prompts come from the coding agents' own histories, in the local profile

- Status: Accepted on 2026-12-14 by the session (ADR 0020), in #449. Jhefferson set automatic
  prompt capture as the next focus on 2026-12-14, Claude Code first, and left the design to the
  session; this settles the direction #419 asked him for.
- Brings automatic capture into scope for prompts, as ADR 0046 (decision 6) and `IDEAS.md`
  required, and amends FR-05 and the out-of-scope list of `REQUIREMENTS.md`.
- Amended in #454: Antigravity CLI is a third agent, and decision 2 says which histories mark
  pasted text.
- Superseded in part by ADR 0057 (#458): decisions 1, 2 and 7. Captured Prompts arrive from each
  agent's hook as they are typed, and no history is read; decisions 3 to 6 stand.

## Context

- Jhefferson found Grifando still too theoretical on 2026-12-14: a Learner has to copy each text
  into the Writing Desk. He set automatic capture as the focus: prompts first, from Claude Code,
  then Codex, Claude and Gemini on the web, and Antigravity. Issues and pull requests come later,
  since agents now write most of them and Grifando would first have to tell AI text from the
  Learner's.
- FR-05 admits only deliberately submitted text, and `REQUIREMENTS.md` keeps automatic capture
  out of scope until an ADR brings it in. #419 laid out three ways: a local queue a hook fills,
  the hosted service, or an import of the agents' transcripts, and recommended the import first.
- Claude Code keeps every prompt typed into it in `~/.claude/history.jsonl`: the text as typed,
  with placeholders where text or an image was pasted, the time, the project and the session.
  Codex keeps `~/.codex/history.jsonl` with the session, the time in seconds and the text, and
  Antigravity CLI keeps `~/.gemini/antigravity-cli/history.jsonl` in Claude Code's shape; neither
  marks pasted text. Claude Code and Codex also run a command on each prompt (`UserPromptSubmit`
  hooks), which gets the prompt as the agent submits it.
- On Jhefferson's machine on 2026-12-14 the Claude Code history held 7,004 entries; the private
  dataset of #419 kept 1,406 English or mixed prompts from it, and more than half of what he
  types is Portuguese.

## Decision

1. In the `local` profile Grifando imports Captured Prompts from the agents' histories the
   Learner names in the server's configuration: `CLAUDE_CODE_HISTORY`, `CODEX_HISTORY` and
   `ANTIGRAVITY_HISTORY`. Each
   agent is off until its variable names a file. The import runs whenever the list of Captured
   Prompts is read, so a prompt typed since the last visit is there on the next one. The `hosted`
   profile captures nothing.
2. Only what the Learner typed is captured: slash commands, `!` shell lines and `#` memory lines
   are skipped, pasted-text and image placeholders are removed, and a prompt keeps its place only
   with at least three words left. Pasted text is often a log or an AI's answer, and the
   placeholders are what lets the history tell it apart. Only Claude Code's history has them,
   and since 2026-12-03 it keeps a short paste inside the text and lists it in `inlinePastes`,
   which the import removes too (#456): a text pasted into Codex or Antigravity CLI counts as
   typed.
3. A Captured Prompt waits in the Learner's database, and no model reads it. The Learner either
   evaluates it, as a work Writing Sample of Text Kind prompt through the Writing Desk's endpoint,
   or sets it aside. Either takes it off the list and erases its text, keeping a hash so that the
   next import does not bring it back.
4. Each Captured Prompt carries a language, English, mixed, Portuguese or unknown, from a count of
   function words only one of the two languages uses (the heuristic of the private dataset's
   import). The list leads with English and mixed, and keeps Portuguese and unknown apart, out of
   sight until asked for.
5. FR-05 becomes: only text the Learner submits is sent to a model; in the `local` profile, the
   prompts of the agents' histories the Learner names are stored on the Learner's machine until
   evaluated or set aside.
6. `GET /api/captured-prompts` lists them and `DELETE /api/captured-prompts/:capturedPromptId`
   takes one off the list, in the `local` profile only. G7 admits `capturedPromptId`: the server
   generates it, and it holds nothing the Learner wrote, as ADR 0023 says of the other IDs.
7. The other ways in come in later units, each under decision 3: a live hook for agents without
   a history, a browser extension for the web chats, and Antigravity once its storage is known.
   Capture in the `hosted` profile waits for a Learner identity beyond the session cookie (HR-01).

## Consequences

- Grifando reads two files outside its data directory, and only those the Learner names. The
  Docker local profile mounts neither: to capture there, the Learner mounts the history file
  read-only and names its path inside the container.
- The histories are not documented interfaces. Tests pin both formats, and an entry the importer
  cannot read is skipped, never logged; a format change stops that agent's import, not the list.
- A Captured Prompt changes nothing on its own: History, Progress and the Academy see it only once
  it is evaluated, as any Writing Sample. Evaluating one spends the Judge's key, as the Writing
  Desk does.
- A prompt dictated by voice reaches the history as typed text: Grifando cannot tell the
  transcriber's English from the Learner's.
- `DATA-POLICY.md` lists Captured Prompts among what the local profile stores.

## Alternatives

- A `UserPromptSubmit` hook as the first way in, Jhefferson's first idea and #419's local queue:
  it sees each prompt at once, but the Learner installs and trusts it in each agent, it cannot
  tell typed text from pasted text, and it misses every prompt typed before it was installed.
  It stays the way in for agents that keep no history.
- The hosted service: it fits the main product (ADR 0046, decision 5), but needs a Learner
  identity and sends every prompt to a server before the Learner chooses any.
- Evaluating every Captured Prompt as it arrives: it would spend the Learner's key on hundreds of
  prompts, most of them Portuguese or a few words long, and take the cost out of their hands.
