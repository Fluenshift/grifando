# 0053. The instants of a bucket may travel in a query string

- Status: Accepted on 2026-11-29 by the session (ADR 0020), for the bucket evidence of #342.
- Amends ADR 0008, as ADRs 0023, 0050 and 0051 amended it. Widens the query keys of gate G7.

## Context

Every point of a Progress chart opens the Evaluations of its bucket (PC-05). The bucket is two
instants, the `from` and `to` its Progress Series gives. ADR 0051 left open whether they may
travel in a query string. ADR 0008 keeps user text out of URLs, because loggers record them, and
gate G7, `scripts/check-url-text.ts`, allows only the query keys it names.

## Decision

1. A query string may also carry `from` and `to`, with `insight=bucket`, on
   `GET /api/progress/evidence`. G7 accepts those two keys and still refuses any other.
2. Each is an ISO instant in UTC, such as `2026-09-07T03:00:00.000Z`. The route decodes both
   with the contract's selection schema, which refuses anything else, an absent key included,
   with 400 `invalid-selection`, the answer every unreadable selection gets.
3. The POST route takes the same selection in its body.

## Consequences

- The values are instants of the Learner's own buckets, a closed shape that no Learner types and
  that holds no text a Learner wrote. A logged URL shows which days the Learner opened.
- The Evaluations of a bucket are those of the period, the current Rubric Version and the Text
  Kind filter whose evaluation instant is at or after `from` and before `to`.

## Alternatives

- Body only, for the bucket too: the GET route would then refuse the selection every other
  insight can make there, though both routes take the same selections (the spec asks for both).
