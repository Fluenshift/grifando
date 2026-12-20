# 0059. Coletados suggests what to evaluate, marks what has waited, and never drops a prompt

- Status: Accepted on 2026-12-15 by the session (ADR 0020), in #464, from Jhefferson's answers
  the same day.
- Changes the hook's queue of #459: a queued prompt no longer goes after seven days.
- Amended in #503: uninstalling one agent's hook deletes that agent's queued prompts, and the
  whole queue only when no other agent's prompt is left in it.

## Context

- Coletados lists every waiting Captured Prompt, English and mixed ones first, and the Learner
  evaluates or sets aside each one by hand. Jhefferson types hundreds of prompts a week, so the
  list outgrows what he reads.
- A session proposed, in #464: a static cut that would keep only the English stretches of a mixed
  prompt, a suggestion of the prompts most worth evaluating, expiry after 14 days, setting aside a
  whole group at once, and an optional triage by the Learner's own model.
- Jhefferson answered that cutting the Portuguese would take away context the Judge uses to read
  the English words around it; that no prompt should expire, since no data should be lost, though
  one that has waited long should say so; and that a triage by a model is welcome as an option,
  but only a person sets a prompt aside, and it matters only for long lists, which his will rarely
  be.

## Decision

1. A mixed prompt stays whole. Its Portuguese is context for the Judge, which already marks
   non-English spans and evaluates the English alone. Only a prompt in Portuguese is set aside on
   arrival (#462).
2. Coletados suggests the few waiting prompts most worth evaluating: those with the most English
   words outside Protected Technical Content. The suggestion is static and costs nothing; the
   Learner still presses Avaliar.
3. No Captured Prompt expires. One that has waited 14 days or more shows how long it has waited.
   The hook's queue keeps each prompt until Grifando takes or refuses it.
4. A triage by the Learner's own model, opt-in and batched, may come later for long lists. It
   only suggests: setting a prompt aside stays the Learner's act. No unit opens for it yet.

## Consequences

- The Judge still reads the Portuguese of a mixed prompt, and its tokens are paid for; the fixed
  part of the Judge's prompt, about 2,000 tokens a call, dwarfs them.
- The queue can grow while Grifando never runs. Uninstalling an agent's hook still deletes that
  agent's prompts from it, and the user service (ADR 0058) keeps Grifando running.
- `docs/product/DATA-POLICY.md` changes with the queue: a prompt stays there until Grifando takes
  or refuses it.

## Alternatives

- The static cut of the Portuguese: it would save little, lose context, and, in Jhefferson's 74
  mixed prompts, often keep English he pasted while it cut his own Portuguese instructions.
- Expiry after 14 days: it loses data, which Jhefferson ruled out.
- Setting aside a whole group at once: not chosen.
