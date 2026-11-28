# 0050. A Text Kind may travel in a query string

- Status: Accepted on 2026-11-28 by the session (ADR 0020), for the Progress filter of #339.
- Amends ADR 0008, as ADR 0023 amended it for path parameters. Widens the query keys of gate G7.

## Context

ADR 0008 keeps user text out of URLs, because loggers record them: a query string carries only
the period, the insight and the Error Category. Gate G7, `scripts/check-url-text.ts`, enforces
that list. Progress and its evidence now accept an optional Text Kind filter (TK-07), and the
Progress charts spec puts it in the query string of `GET /api/progress` and
`GET /api/progress/evidence`, beside the period. The Text Kind is one of a closed set, `prompt`,
`issue`, `pull-request` or `other`, that the Learner picks from a list. They never write it.

## Decision

1. A query string may also carry `textKind`. G7 accepts that key and still refuses any other.
2. Each route that reads it decodes it against the closed set. `GET /api/progress` answers 400
   `invalid-text-kind` for any other value, and `GET /api/progress/evidence` folds it into its
   one `invalid-selection` answer, as it does for the period and the selection. The SPA keeps
   the filter in its own URL (`/progress?textKind=...`) and drops a value that is not a kind.
3. `POST /api/progress/evidence`, which carries a Correction's text in its body, takes the
   filter in the body too.

## Consequences

- The Progress filter can be linked, bookmarked and kept by the browser's back button, like the
  period.
- Text a Learner wrote still never travels in a URL. A logged URL now shows which kind of text
  a Learner filtered by, which tells no more than the period does.
- The Progress charts spec also plans a `timeZone` query key (#341). That key is not a closed
  set, so it needs its own decision before G7 admits it.

## Alternatives

- Send the filter in a request body only: `GET /api/progress` would become a POST, and the
  SPA's link to a filtered Progress page would need history state, as a Correction does, for a
  value that holds nothing the Learner wrote.
- Admit any closed-set value in G7 without naming it: G7 reads source text and cannot tell a
  closed set from free text, so each key stays named.
