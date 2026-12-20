# 0054. The visual language is Caderno grifado

- Status: Accepted on 2026-12-02. Jhefferson chose H, Caderno grifado, in its wide layout, among
  the proposals of #333 ([comment](https://github.com/Fluenshift/grifando/issues/333#issuecomment-7359773543)),
  without waiting for a second vote from Levy (#398).
- Supersedes ADR 0009.
- Decision 2.4 superseded in part by ADR 0060 and ADR 0061 on 2026-12-20: a narrow screen stacks
  Novo texto, the text and the Errors, with no corrected version after them.

## Context

- ADR 0009 combined old Grifando's cream editorial system (one violet accent, Inter Light, no
  shadows) with PE's Evidence Lens layout. ADR 0046 called for a redesign, and ADR 0048 moved
  the interface to Brazilian Portuguese with it.
- #333 ran four rounds of visual proposals on `prototype/333-visual-directions`, A to H.
  Jhefferson voted F, a notebook; Levy voted G, the same marks on a clean page, for three
  reasons: the correction written above the error, a Progress table across the whole page, and
  Novo texto first. H is F with those three changes.
- Jhefferson leads Grifando's product decisions. He chose H, and he will check each screen and
  element as it lands: the fine adjustments come over time.

## Decision

1. **A corrected notebook.** Grifando's screens are a student's notebook on a desk that a
   teacher corrects: the Learner's English in a serif on ruled lines, the interface in a sans,
   each error under a yellow highlighter, each correction in red pen.
2. **Layouts.**
   1. The Writing Desk, the Evaluation page, the Academy home and the Exercise are an open
      notebook: two pages joined by a thin binding stitched in red thread, the Learner's writing
      or work on the left page and the corrections and notes on the right page. The Writing Desk
      puts Novo texto first, on a strip of paper above the notebook.
   2. Progress is one wide sheet with a red margin line: the figures in a row, the Finding Rate
      trend beside Finding Rate by Text Kind, the category-by-day table across the whole sheet,
      then the Progress Insights.
   3. Every other screen is a page or a sheet of the same notebook.
   4. The wide layout fills the screen from 1100 px wide, up to 1760 px. Narrower screens stack
      the same parts in one column, in reading order: Novo texto, the text, the Errors, the
      corrected version.
3. **Marks.**
   1. A Finding: a highlighter stroke over its original text, its number, and its Correction
      written in pen above it, between the ruled lines. Its note on the right page repeats the
      Correction beside the struck original, with the explanation and its tags (Error
      Category, Finding Severity, Vem do português).
   2. A Suggestion: a dotted blue underline, and a note in blue pen marked "Sugestão, não é
      erro".
   3. The Overall Score: the number and its Proficiency Band written in pen inside a hand-drawn
      loop, beside the list of bands with the current one underlined in red.
   4. A choice, such as the Text Kind: the chosen option circled in pen. A period: the chosen one
      underlined with the highlighter.
   5. An Attempt: a wrong answer struck through in red with the right one in pen above it, and a
      tick or a cross in pen.
   6. Hovering or focusing a mark lights its note, and the other way round.
4. **Type**, all under the SIL Open Font License, latin only, served by the build (QR-08):
   Fraunces for headings and the wordmark; Source Serif 4 for English (the Learner's text, the
   Corrections, the corrected version, the practice); Inter for the interface in Portuguese;
   Caveat for the pen; JetBrains Mono for code and Protected Technical Content.
5. **Colors**: the desk `#efe8da`, the paper `#fdfbf6` and `#f5efe3`, the ink `#1e1b16`,
   `#4f483e` and `#675f53`, the rule `#e2d8c4`, the ruled line `#c9d8ea`, the margin red
   `rgba(200, 60, 50, 0.42)`, the highlighter `rgb(255, 222, 74)`, the pen `#b8370a`, the blue
   `#1f4e8c` and the green `#2f6b3f`. Text meets WCAG AA contrast.
6. **Mastery Level and Recall stay off the screens.** The Academy still uses them to pick and
   order practice; a Mistake Pattern shows how many times it came back instead.
7. **The reference is H on the prototype branch**: `apps/web/prototype/visual-directions/` on
   `prototype/333-visual-directions`, its files, screenshots and `GLOSSARIO.md`. A screen with
   no prototype follows the nearest one. Corrections that keep decisions 1 to 6 need no new ADR.
8. Screen tests assert roles, labels and the Portuguese copy, not layout, as under ADR 0009.

## Consequences

- Old Grifando's cream system, its violet accent and Inter Light retire, and so does the Evidence
  Lens as a layout rule; the notebook keeps its idea, the evidence beside the writing.
- Fraunces and Caveat join the bundled fonts, and Inter, Source Serif 4 and JetBrains Mono change
  weights; `docs/product/ASSET-LICENSES.md` lists them.
- Each screen switches to Portuguese in the unit that rebuilds it (ADR 0048, decision 6.1):
  #399 lays the foundation, and #400 to #407 build the screens.
- The proposals A to G leave the prototype branch; its history keeps them at `6b28809`.

## Alternatives

- F, Jhefferson's first vote: the notebook without Levy's three changes.
- G, Levy's vote: the marks on a clean white page, without the notebook.
- A to E, the earlier rounds of #333, and B, ruled out in the first.
- Waiting for Levy's vote on H: Jhefferson chose to move, and to settle details as he checks the
  built screens.
