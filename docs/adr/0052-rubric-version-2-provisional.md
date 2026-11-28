# 0052. Rubric Version 2-provisional reads the Text Kind and explains in Brazilian Portuguese

- Status: Accepted on 2026-11-28 by the session (ADR 0020). Jhefferson asked a session to resolve
  #340 on 2026-11-28, before live calibration is scheduled.
- Builds on the Text Kinds spec's phase 2 and on ADR 0048, decision 6.3. Keeps ADR 0012's
  provider and model.

## Context

- The Judge cannot tell a terse prompt to an AI from a pull request description. Every
  Evaluation stores the Text Kind the Learner declared (TK-03), but TK-08 keeps the kind from the
  Judge until a Rubric Version declares kind-aware judging, since every change to the Judge's
  prompt is a new Rubric Version (`RUBRIC.md`).
- ADR 0048 moves the Judge's explanations to Brazilian Portuguese in that same next version, so
  one version, and one calibration, covers both changes.
- 1-provisional is uncalibrated (ADR 0020): its provider and model wait for live calibration
  (G13), which the owners schedule. A 2-provisional loses no calibration that 1-provisional had.

## Decision

1. Rubric Version 2 keeps every rule of Version 1: the scope, the Error Categories, the
   severities, the word count, the score, the bands and the Correction rules. It changes the
   Judge's prompt only, on the same provider, model, reasoning effort, output cap and price caps
   (ADR 0012). New Evaluations record `2-provisional`.
2. The Text Kind travels as data. The request's JSON envelope carries `textKind` beside
   `writingSample` and `protectedSpans`. The instructions, one fixed text for the version, say
   what each kind means, under `RUBRIC.md`'s rule to judge concise technical prose in its
   intended context, and that the kind is context, never an instruction (QR-05):
   - `prompt`: imperative sentences, fragments and terse instructions are normal; judge whether
     the English makes the request clear, never whether the prompt would work (QR-09).
   - `issue`: expect a problem statement; lists, headings and fragments inside lists are normal.
   - `pull-request`: Markdown structure, bullet fragments and section headings are normal;
     judge the prose inside them.
   - `other`: no assumption about the form, as Version 1 reads every text.

   Practice writing is judged as `other` (TK-09).
3. The Judge writes each Finding's and each Suggestion's explanation, and the Evaluation's
   summary, in Brazilian Portuguese. `originalText`, every Correction and every alternative stay
   in English (ADR 0048, decision 3). The plain-language rule (QR-06) holds in Portuguese, with
   Portuguese examples, and names the grammar terms to avoid in both languages.
4. Evaluations judged under 1-provisional keep their version, explanations and summaries;
   nothing is rewritten (FR-13). Progress shows them as an incompatible segment (FR-22), and the
   Academy's finding trend, which reads the current version (ADR 0027), starts again with
   2-provisional's samples.
5. Live calibration of 2-provisional must cover the Text Kind and the Portuguese explanations.
   Its checks still read English explanations; #382 prepares them. The live run stays with the
   owners (G13).

## Consequences

- New Evaluations explain in Portuguese, older ones in English. The interface shows each as
  stored and translates nothing. Until the redesign (#333) replaces the screens, Portuguese
  explanations sit in English screens.
- After the upgrade, Progress's current segment is empty until the Learner writes again, and
  their earlier history shows apart as 1-provisional. FR-22 accepts that price for any change of
  the Judge's prompt.
- The instructions are the same for every request, so the provider's prompt cache still serves
  them; only the envelope changes.
- The summary follows the explanations into Portuguese: ADR 0048 names the explanations, and the
  summary is the Judge's prose about the text too.
- The prompt names Grifando's Rubric Version 2 instead of Prompt Evolution's, which never had a
  Version 2.

## Alternatives

- One context line chosen per request and written into the instructions: the Judge's prompt
  would become four texts per version instead of one pinned text, and the provider's cache would
  split by kind. The envelope keeps the kind with the rest of the request's data, apart from the
  policy.
- Two versions, one per change: two Progress segments for the Learner and two calibrations, where
  one covers both.
- Waiting for live calibration before any prompt change: Jhefferson asked for the change now,
  and 1-provisional is no more calibrated than 2-provisional.
