# 0055. A fix to Protected Technical Content detection keeps the Rubric Version

- Status: Accepted on 2026-12-14 by the session (ADR 0020), in #430. Jhefferson asked on
  2026-12-14 to measure Grifando's text detection on his real prompts and to improve it.
- Builds on `RUBRIC.md`'s version rule and on ADR 0052.

## Context

- `RUBRIC.md` defines Protected Technical Content (code, structured data, commands, paths,
  identifiers, logs) and leaves it out of Findings and out of the English word count.
  `findProtectedTechnicalContent` in `packages/core/src/protected-content.ts` implements that
  definition with heuristics, and its spans travel to the Judge in the request's envelope.
- `RUBRIC.md` makes a new Rubric Version by default when the provider, model, reasoning config,
  structured contract, prompt, word-count rule or score formula changes. The detector is not on
  that list, yet its output moves the English word count and what the Judge may mark.
- Run offline over 1,406 real prompts (the private dataset of #419), the detector protected whole
  lines of English prose because they started with a path or a command's name, mistakes
  included, and left file names, flags, domains and other identifiers to be counted as English.
  Both misses break `RUBRIC.md`'s own definition.
- Both Rubric Versions are provisional and uncalibrated (ADR 0020, ADR 0052), and a new version
  empties the Learner's current Progress segment until they write again (ADR 0052).

## Decision

1. The detector implements `RUBRIC.md`'s definition. A change that makes detection match that
   definition more closely is a fix and keeps the Rubric Version: new Evaluations record the
   current version, and Progress keeps them in one segment with the earlier ones.
2. A change of the definition itself, such as protecting a new kind of text or releasing one the
   definition names, is a new Rubric Version, as `RUBRIC.md` requires of the word-count rule.
3. Each detection fix gives, in its pull request, the measurement before and after on the private
   real-prompt set: counts only, never a prompt's text (#419).

## Consequences

- Within one Rubric Version, two Evaluations of the same text may differ by the detection fixes
  between them: a few words of the English word count, and a Finding the Judge could not make
  inside a span that was protected before. Stored Evaluations keep their spans, scores and word
  counts (FR-13).
- Detection fixes ship as they are found, with no calibration or Progress split to wait for.
- The live calibration (`packages/core/src/live-calibration.ts`) runs the detector over its
  fixtures, so a fix reaches its expected spans too.

## Alternatives

- A new Rubric Version for every detection change: each fix would empty the Learner's current
  Progress segment for a difference of a few words, and 2-provisional has no calibration to
  protect.
- A detector version stored on each Evaluation beside the Rubric Version: exact, but a column, a
  contract field and a migration for a difference of a few words per Evaluation.
