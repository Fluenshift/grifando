# 0061. Only the Academy's screens show the corrected version

- Status: Accepted on 2026-12-20 by the session (ADR 0020), in #507. Jhefferson chose it the same
  day, asked after the milestone review of PRs #502, #504 and #505.
- Supersedes ADR 0060, decision 2.

## Context

- ADR 0060 took the corrected version and its Copiar out of a work text's notebook, on the
  Writing Desk and the Evaluation page, and kept them in the notebook of a practice text, one
  sent with "É treino" on the Writing Desk. It read "Treino continua mostrando", in Jhefferson's
  choice, as the practice origin, whose word on screen is treino.
- Treino is also the Academy's name in the menu, and his choice on #486 named the Academy's own
  screens as the ones that keep the corrected version: the practice result at `/write` and the
  Interview's feedback.
- Asked which he meant, he chose to leave it out of a practice text's notebook too.

## Decision

1. The notebook of an Evaluation shows no corrected version and no Copiar, on the Writing Desk
   and on the Evaluation page, whatever the text's origin. Each Finding keeps its Correction in
   pen above the highlighted error, and in its note. A practice text's dateline still says
   Treino.
2. Only the Academy's own screens show the corrected version: the practice result at `/write`
   and the Interview's feedback.
3. ADR 0060's decisions 1 and 3 stand: the server still builds the corrected version, the
   contract and the database keep it, and the Rubric Version stays.

## Consequences

- Every notebook follows one rule, so ticking "É treino" no longer hands over the ready text, and
  the Writing Desk shows the same notebook as the Evaluation page.
- `docs/product/REQUIREMENTS.md`, FR-15, no longer lists the corrected text among what opening a
  record shows.

## Alternatives

- Keep the corrected version in a practice text's notebook, as ADR 0060 decided, since practice
  is where Grifando teaches. The Writing Desk's notebook is where the Judge classifies errors,
  though, and the same text would read differently by one checkbox.
