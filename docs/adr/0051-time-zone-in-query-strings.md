# 0051. A time zone may travel in a query string

- Status: Accepted on 2026-11-28 by the session (ADR 0020), for the Progress Series of #341.
- Amends ADR 0008, as ADR 0023 and ADR 0050 amended it. Widens the query keys of gate G7.

## Context

The Progress Series buckets a period's Evaluations by calendar day, or by ISO week for all
history (PC-01). A day starts at midnight where the Learner is: bucketed by UTC days, an
Evaluation written at 23:30 in São Paulo lands on the next day. So `GET /api/progress` needs the
Learner's time zone, and the Progress charts spec puts it in the query string, beside the period
and the Text Kind. ADR 0008 keeps user text out of URLs, because loggers record them, and gate
G7, `scripts/check-url-text.ts`, allows only the query keys it names. ADR 0050 admitted the Text
Kind, one of a closed set the code lists, and left the time zone for its own decision: the code
cannot list its values.

## Decision

1. A query string may also carry `timeZone`, the IANA name of the Learner's time zone. G7
   accepts that key and still refuses any other.
2. The SPA sends the name the browser reports (`Intl.DateTimeFormat().resolvedOptions()`), never
   a name the Learner types, and sends none when the browser cannot name its zone.
3. `GET /api/progress` reads the name through the runtime's time zone database (`Intl`): a name
   it does not know is refused with 400 `invalid-time-zone`, after the period and the Text Kind
   are checked, and a known name is used by its canonical spelling. Without one, days and weeks
   are UTC's.

## Consequences

- The values are a closed set in practice, the names of the runtime's time zone database, their
  aliases and fixed offsets such as `+03:00`, though no list in the code holds them. None is
  text a Learner wrote.
- A logged URL shows the Learner's time zone: a coarse location, less precise than the IP
  address every request already carries. Grifando never stores the zone.
- Effect caches a time zone under the name it is given. The route hands it only canonical names,
  so requests that spell one zone in many cases cannot grow that cache.
- A newer browser may know a zone the server's runtime does not yet know; Progress then answers
  400 until the server's Node.js is upgraded.
- Evidence of a bucket (#342) adds instants to the evidence route's selection; if they travel in
  a query string, those keys need their own decision too.

## Alternatives

- A UTC offset in minutes: a numeric closed set, but an offset changes with daylight saving
  time, so a 30-day series across a change would put an hour of Evaluations in the wrong day.
  The name carries the zone's rules.
- The list `Intl.supportedValuesOf("timeZone")` as the check: Node's list leaves out `UTC` and
  names browsers report, such as `Asia/Kolkata`, so those Learners would get 400.
- A request header: it keeps the zone out of logged URLs, but splits Progress's parameters
  between a URL that G7 checks and a header nothing checks, for a value that tells less than the
  IP address beside it.
- UTC days on the server, regrouped by the web app: the web app would need the Evaluations and
  the time zone rules, the duplication the Progress charts spec rejects.
