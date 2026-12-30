# 0062. Leitura reads Wikipedia and arXiv from the server, and shows each source's licence

- Status: Accepted on 2026-12-21 by Levy (`levyrodrigues23`, an owner), in #512, for #494.
  Jhefferson leads Grifando's product decisions and Treino is his lane, so he may overturn it.
- Builds on ADR 0046 (Vocabulary stays out) and ADR 0012 (the Trainer's keys, BYOK when hosted).
  The spec is `docs/specs/2026-12-21-article-reading.md`.

## Context

- #494 asks for Leitura: the Learner reads an excerpt of a current English tech text, does
  Exercises built from it and writes about it.
- The product makes no outbound request today except the model calls (ADR 0013, ADR 0058). Leitura
  adds requests to third-party hosts, in the hosted profile too.
- dev.to was the first candidate. Its terms grant no reuse licence (<https://dev.to/terms>,
  sections 2 and 7), so an excerpt, let alone Exercises built from it, is not clearly allowed.
- Sources were chosen by reading their licence pages on 2026-12-21; the spec cites each URL.

## Decision

1. **Where.** Leitura lives in Treino, not on its own screen. Its summary goes to the Writing
   Desk as a practice text and no evaluation path is new (spec, decision 1).
2. **Sources.** Two Article Sources, on a fixed allowlist of hosts: `en.wikipedia.org`
   (primary, CC BY-SA 4.0) and `export.arxiv.org` (secondary, abstracts only, CC0 metadata). Adding
   a host needs a change to the allowlist, to the spec and to this ADR's successor, with the
   licence page read first.
3. **Outbound requests.** The server alone calls the allowlisted hosts, over HTTPS, with a
   timeout, a descriptive `User-Agent` that carries a contact address, and each host's rate
   limit: Wikimedia's 200 requests a minute for a compliant client with `Retry-After` honoured,
   arXiv's one request every three seconds on one connection. The browser calls none of them
   (the hosted Content Security Policy needs no new `connect-src`). No Learner data goes out: not
   an id, a text, a Finding or a topic's link to a Learner; a request names an article or a query
   only. A failing source leaves cached Articles in place (RD-15).
4. **Caching.** Every Article is stored once, shared by Learners and holding only public text and
   the Trainer's output: the title, author, link, tags, licence and an excerpt of at most 1,200
   characters, never the whole text.
5. **Licences and attribution.**
   - Wikipedia: every excerpt shows the title, a link to the article and "CC BY-SA 4.0" linked to
     its text. Exercises built from an excerpt are Adapted Material shown to the public, so they
     are published under CC BY-SA 4.0 with the same notice and a link to the article. The rest of
     Grifando keeps its own licence.
   - arXiv: CC0 asks for no credit; Leitura still shows title, authors and a link to the abstract
     page. Only the abstract is kept, never an e-print.
6. **Vocabulary stays out.** No word list, saved word or review card comes from an Article (ADR
   0046, decision 2.2).
7. **Cost.** The Trainer writes an Article's Exercises once, cached per Article. A miss calls it
   with the Learner's own key when hosted (BYOK, ADR 0012) and the server's key locally; a hit
   costs nothing.
8. **dev.to is excluded** as a source of text: no licence. Its API may give titles, authors and
   links later, never text that Exercises read.

## Consequences

- `docs/product/REQUIREMENTS.md` gains RD-16 and RD-03 and RD-04 name the hosts and the etiquette.
- The builder of the readers re-reads each licence page and widens the hosted rate limits and
  Content Security Policy only if a check shows they need it (HR-03, HR-04).
- Exercises from Wikipedia carry a CC BY-SA 4.0 notice wherever they show. Whether that notice is
  enough is untested, and a lawyer's reading would settle it.
- Wikimedia may block a missing or generic `User-Agent` without notice, so a build that ships
  without the contact address fails Leitura on Wikipedia.
- An Article nobody opened has no density from the Trainer yet, so its excerpt gives one: the share
  of sentences that show each category a word list can find (#540).
- No MCP server is involved: MCP serves an agent at work, and the product calls the two HTTP APIs
  itself.

## Alternatives

- **dev.to.** The richest supply of current tech writing, but no licence; left out.
- **The Conversation.** CC BY-ND 4.0 bars sharing Adapted Material, and Exercises built from the
  text are that; link only.
- **MDN, Stack Exchange.** CC BY-SA, so legally like Wikipedia, but MDN is reference prose and
  Stack Exchange is informal Q&A with a per-author credit; either may be added later under
  decision 2.
- **freeCodeCamp News, GitHub Blog.** No licence found, and freeCodeCamp bars crawling.
- **Hacker News API.** Links and comments with no content licence; links only.
- **Permissively licensed blog feeds.** The spec's first fallback, dropped: no feed was checked,
  and each needs its own licence reading.
