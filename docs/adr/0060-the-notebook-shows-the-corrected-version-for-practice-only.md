# 0060. The notebook shows the corrected version for practice only

- Status: Accepted on 2026-12-20 by the session (ADR 0020), in #486. Jhefferson chose option 2
  of #486 the same day, as Levy had voted on 2026-12-18.
- Changes ADR 0054, decision 2.4: on a narrow screen, a work text's notebook stacks Novo texto,
  the text and the Errors, with no corrected version after them.
- Decision 2 superseded by ADR 0061 on 2026-12-20: a practice text's notebook shows no corrected
  version either, and only the Academy's screens show it.

## Context

- Every Evaluation holds a corrected version: the Writing Sample with each Finding's Correction
  applied (`applyCorrections`, `packages/core/src/rubric-v1.ts`). The notebook of an Evaluation,
  on the Writing Desk and on the Evaluation page, ended its right page with it under "Versão
  corrigida", beside a button that copied it.
- Jhefferson said on 2026-12-15 that the model should not hand back a corrected text: the Judge
  classifies the errors, and the Academy teaches. Levy added that a ready answer gets copied, and
  the Learner learns less from it.
- #486 offered three options: keep the corrected version everywhere; leave it out of the
  notebook, keeping the data and the Academy's screens; or have the Judge write no Correction and
  no corrected version, which needs a new Rubric Version, a contract change and a migration.

## Decision

1. The notebook of a work text's Evaluation shows no corrected version and no Copiar, on the
   Writing Desk and on the Evaluation page. Each Finding keeps its Correction in pen above the
   highlighted error, and in its note.
2. A practice text keeps it. The notebook that the Writing Desk shows after "É treino", whose
   dateline says Treino, ends with the corrected version and Copiar, as the Academy's own screens
   do (the practice result at `/write` and the Interview's feedback). Practice is where Grifando
   teaches.
3. The server still builds the corrected version, the contract and the database keep it, and the
   Rubric Version stays. The change is the screen's alone, and a screen change undoes it.

## Consequences

- The Evaluation page cannot tell a practice Evaluation from a work one, since an Evaluation
  carries no origin, so it leaves the corrected version out of every Evaluation it opens.
- The Writing Desk's empty right page no longer promises a corrected version.

## Alternatives

- Keep the corrected version everywhere: it hands over the Learner's text rewritten, which reads
  as the model correcting it, the thing Jhefferson does not want.
- Have the Judge write no Correction and no corrected version: each mark would lose what is
  right, which the Learner needs to understand a mark at all, and it costs a Rubric Version, a
  contract change and a migration. It can still follow if leaving the corrected version out
  still feels like correcting.
