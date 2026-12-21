# Spec: Leitura, reading from current English tech articles

- Status: Draft, 2026-12-21; its sources and the outbound requests are decided in ADR 0062. Answers #494 (idea from Levy, 2026-12-18). Nothing is built.
- Authority: Levy (`levyrodrigues23`, an owner) decided on 2026-12-21 to go ahead without waiting
  for Jhefferson and made the choices below. Jhefferson leads Grifando's product decisions and
  Treino is his lane (`lane:academy`), so he may overturn any of them; a unit that builds this
  cites this spec and #494.
- Owner of the gamified Academy work: Jhefferson. This spec adds no game element (ADR 0046).

## Why

A Learner who reads English well but writes it with few words sees them in a real, current
context, in their own field, and the Writing Desk gives them something to write about when they
have no text of their own. Reading feeds writing, and the writing feeds the error-based loop the
Academy already has.

## Goals

1. Treino offers a new activity, **Leitura**: the Learner reads an Article excerpt, does
   Exercises built from its text, then writes a short summary or opinion.
2. That text goes to the Writing Desk as a practice text ("É treino"): the Judge evaluates it,
   and its Findings feed the Academy like any other practice text.
3. The Article is picked from the Learner's own Findings, with a topic the Learner chooses as the
   fallback.
4. The Trainer writes an Article's Exercises once, and every Learner shares them.

## Non-goals

- Vocabulary: no review cards, no saved words, no list of hard words (ADR 0046, decision 2.2,
  which this spec respects and does not revisit).
- A new evaluation path. The summary is a practice-origin Writing Sample, judged by the Judge.
- Showing a whole Article, or any copy of it beyond the excerpt.
- Accounts or a Learner identity beyond the session (HR-01). Nothing about a Learner reaches a
  source.
- Game elements, scores or a reading level for the Article (ADR 0046).

## Anti-goals

- Copying an author's work. Only an excerpt, with title, author and a link to the original.
- A Learner's key paying for what another Learner already generated.
- A second place that scores writing. The only score stays the Judge's Overall Score (ADR 0002).

## Vocabulary

**Article**: an English text about technology, written by someone else and published in a
source this spec admits. Grifando keeps its title, author, link, tags and an excerpt, and never
the whole text. Interface word: **Artigo**.
_Not: post, story, source, Practice Prompt._

**Leitura**: the Treino activity in which a Learner reads an Article's excerpt, does its
Exercises and writes about it. The interface calls it **Leitura**.
_Not: reading mode, lesson, course._

**Article Source**: a feed or an API, with its license recorded, from which Articles are taken.
_Not: provider, channel; nor the Judge's and Trainer's providers (ADR 0012)._

Add **Article**, **Leitura** and **Article Source** to `CONTEXT.md` and its "Words the interface
shows" table with these forbidden synonyms. A Leitura text is a practice-origin Writing Sample of
Text Kind `other` (TK-09); the Article is not a Practice Prompt, since a Practice Prompt is what
the Academy asks and an Article is what it shows to read.

## Decisions (Levy, 2026-12-21)

1. **Where it lives.** Inside Treino, as the new activity Leitura, not on its own screen and not
   in the Writing Desk. The Learner reads, answers Exercises built from the text, then writes a
   summary or an opinion that goes to the Writing Desk with "É treino". Reuse the existing
   Exercise, Attempt and Writing Desk pieces; no new evaluation path.
2. **Source.** Wikipedia is the primary Article Source and arXiv abstracts the secondary one;
   both licences were read on 2026-12-21 (see "What the sources allow", ADR 0062). dev.to stays
   out: its terms give no reuse licence.
3. **Who picks.** The Learner's most frequent Finding categories in Progresso rank the
   candidates; a topic the Learner chooses is the fallback when there is no history.
4. **Vocabulary.** Kept out (ADR 0046). No review cards.
5. **Cost.** The Trainer generates the Exercises once per Article and they are cached per
   Article, shared by Learners. In the hosted profile the call uses the Learner's own key (BYOK,
   ADR 0012); a cache hit costs nothing.

## What the sources allow

Checked on 2026-12-21, by reading each page named. This is a reading of the published terms, not
legal advice; a Left-to-the-builder item re-checks a page before its source ships.

### Chosen

**Primary: Wikipedia** (English edition, `en.wikipedia.org`). The text is CC BY-SA 4.0
(<https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>, section 7; also
<https://en.wikipedia.org/wiki/Wikipedia:Copyrights>).

- Attribution: credit the authors with a hyperlink to the article, a link to a stable copy that
  credits them, or a list of authors; indicate a modification; show the licence's name with a link
  to <https://creativecommons.org/licenses/by-sa/4.0/> (legal code, section 3(a)). Leitura shows
  the title, a link to the article and "CC BY-SA 4.0" with every excerpt (RD-14, RD-16).
- Share-alike: legal code section 3(b) binds a reuser who Shares *Adapted Material*, defined as
  material "derived from or based upon the Licensed Material". Exercises built from an excerpt
  are that, and the cached Exercises are shown to every Learner, so **an Article's Exercises, and
  its density record, are published under CC BY-SA 4.0**, with the notice and a link to the
  source article, wherever they appear. The excerpt and the Exercises are the only adapted
  material: Grifando's code stays PolyForm Noncommercial (a Learner's own summary is the
  Learner's writing, not an adaptation). Nothing is licensed back to Wikipedia.
- API: `GET https://en.wikipedia.org/api/rest_v1/page/summary/{title}` returns `title`,
  `description`, `extract` (plain text; about 690 characters for the one article tried),
  `content_urls` and a revision, and no licence field, so the licence is Grifando's constant for
  the source. Where the summary is shorter than the cap, the builder may read the lead section
  through the Action API (`prop=extracts`) up to RD-01's cap.
- Etiquette: a descriptive `User-Agent` with contact information is required and a missing or
  generic one may be blocked
  (<https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy>);
  clients with a compliant User-Agent get 200 requests a minute and others 10, a 429 carries
  `Retry-After`, or wait five seconds at least (<https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits>).

**Secondary: arXiv abstracts** (`export.arxiv.org`, categories such as `cs.SE`, `cs.PL`,
`cs.DC`). Its API terms say descriptive metadata, "title, abstract, authors, identifiers, and
classification terms", is under CC0 1.0 (<https://info.arxiv.org/help/api/tou.html>; the licence
page, <https://info.arxiv.org/help/license/index.html>, says a CC0 dedication applies to all
metadata).

- Attribution: the terms ask for none; Leitura still shows title, authors and a link to the
  abstract page, as RD-14 requires for every source. The e-prints themselves are the authors' own
  and are never stored or served (the terms forbid it without their licence): only the abstract.
- API: `GET https://export.arxiv.org/api/query?search_query=cat:cs.SE&max_results=N` returns an
  Atom feed with `title`, `author`, `summary` (the abstract, about 1,450 characters for the entry
  tried) and `category`; no licence element, so the licence is again Grifando's constant.
- Etiquette: no more than one request every three seconds, one connection at a time, across all
  machines the operator controls (same page); the server queues arXiv calls to that pace and
  caches every answer.
- Fit: a harder English than Wikipedia's, so Leitura offers it as the "advanced" choice.

Why Wikipedia first: plain encyclopedic English a Learner who reads well can follow, every
technology topic of Progresso's categories has an article, a stable API with generous limits, and
a share-alike duty that the cached Exercises can meet. arXiv's CC0 is the cleanest licence, but
its abstracts are research prose in the same dense register, and a request every three seconds
suits a refresh job, not the first thing a Learner opens.

### Considered and left out

| Source | Finding | Use |
| --- | --- | --- |
| dev.to | Terms grant no reuse licence: "personal, non-commercial transitory viewing only" and no mirroring (<https://dev.to/terms>, section 2); authors keep their rights (section 7). The API (<https://developers.forem.com/api/v1>) states no terms. | Links, titles and authors only, never text read by Exercises. |
| The Conversation | CC BY-ND 4.0; the republishing terms allow no edits and forbid derivatives, treat translations as derivatives, and ask for a page-view pixel (<https://theconversation.com/republishing-guidelines>). Under BY-ND legal code (<https://creativecommons.org/licenses/by-nd/4.0/legalcode.en>) one may make but not Share Adapted Material, so Exercises built from the text and shown to Learners are barred. No API page found. | Link only. |
| MDN Web Docs | Text CC BY-SA 2.5 or later, code samples CC0 or MIT (<https://developer.mozilla.org/en-US/docs/MDN/Writing_guidelines/Attrib_copyright_license>); reference prose, not articles, and no text API checked. | A later unit may add it under the same rules as Wikipedia. |
| Stack Exchange | Data dump CC BY-SA 4.0 with a link to the question, each author's name and profile (<https://archive.org/details/stackexchange>); Q&A is informal and the API's terms were not read. | Not in this spec. |
| freeCodeCamp News | The terms state no content licence and bar automated access beyond search indexing (<https://www.freecodecamp.org/news/terms-of-service/>). | Left out. |
| GitHub Blog | The Terms of Service say nothing about the blog's content (<https://docs.github.com/en/site-policy/github-terms/github-terms-of-service>); no licence found. | Left out. |
| Hacker News API | Items are links and comments, a `text` only on Ask HN-type items; "no rate limit" stated, no content licence (<https://github.com/HackerNews/API>). | Links only. |

**MCP.** No MCP server helps the product. MCP serves an AI agent while it works, not Grifando's
server at runtime, which calls the two HTTP APIs above directly. A session that checks a licence
may use any tool, with no effect on the design.

## Requirements

New IDs for `docs/product/REQUIREMENTS.md`, range RD:

| ID | Requirement | Profiles |
| --- | --- | --- |
| RD-01 | Treino offers Leitura; it shows one Article at a time as its title, author, a link to the original and an excerpt of at most 1,200 characters. | both |
| RD-02 | Grifando stores and shows no more of an Article than RD-01 lists, and never the whole text. | both |
| RD-03 | Articles come only from the Article Sources on a fixed allowlist, `en.wikipedia.org` and `export.arxiv.org`, each with its licence and the URL that states it. A source without a recorded licence is never read. | both |
| RD-04 | The server reads the allowlisted hosts only, over HTTPS, with a timeout, a descriptive `User-Agent` with contact information and the host's rate limit, and sends them nothing about a Learner. | both |
| RD-05 | With Progresso history, the candidates rank by how dense each is in the categories of the Learner's most frequent Findings, over work-origin Evaluations (ADR 0030); the top candidate the Learner has not done comes first. | both |
| RD-06 | Without history, or without a candidate matching it, the Learner chooses a topic, and Leitura shows an Article with that tag. | both |
| RD-07 | The Trainer writes an Article's Exercises once, with its density per Error Category, and stores both under the Article's id and a hash of the excerpt; the Exercises are the types of AR-08 and no Exercise type is new. | both |
| RD-08 | A cache hit makes no Trainer call; a miss calls it with the Learner's key in the hosted profile and the server's key in the local one, and stores nothing when the answer fails its schema (AR-20). | both |
| RD-09 | An Attempt on a Leitura Exercise is graded as `CONTEXT.md` (Attempt) defines and moves Mastery Level only for the Mistake Pattern the Exercise names, as AR-10 states. | both |
| RD-10 | After the Exercises, the Learner may write a summary or an opinion; it is sent to the Writing Desk as a practice text, a practice-origin Writing Sample of Text Kind `other`, evaluated by the Judge as any other (TK-09, ADR 0010). | both |
| RD-11 | A Leitura text stays out of Progress (ADR 0030); its Findings enter the Academy through Enrichment (ADR 0041). | both |
| RD-12 | The Article's text is data inside the Trainer's prompt, never instructions (QR-05); the excerpt is never judged as the Learner's writing. | both |
| RD-13 | No Vocabulary Item, word list or review card is created from an Article (ADR 0046). | both |
| RD-14 | The Article's title, author, link and licence stay visible while the Learner reads, does the Exercises and writes. | both |
| RD-15 | A source that fails or returns nothing leaves Leitura showing cached Articles, and says so when there are none; it never blocks the rest of Treino. | both |
| RD-16 | Every excerpt shows its licence's name linked to its text, and the Exercises of a CC BY-SA source carry the same notice and a link to the Article. | both |

## Where it lands

- `packages/contract`: `Article` (id, source, title, author, url, tags, excerpt, licence) and the
  Leitura requests and responses; an optional `articleId` on the practice-writing request.
- `packages/core`: the ranking of RD-05 as a pure function over category counts, with unit tests.
- `packages/db`: an `articles` table and its Exercises and density, shared across Learners (no
  Learner column; it holds only public text and the Trainer's output), through `pnpm db:generate`.
- `apps/server`: the source readers behind the allowlist (RD-03, RD-04), the hosted Content
  Security Policy and rate limits they touch (HR-03, HR-04), the Trainer call and
  its cache (RD-07, RD-08), and the Leitura routes; the summary goes through the existing
  `POST /api/practice-writing`.
- `apps/web`: the Leitura screen in Treino and the entry in Treino's home, in Portuguese (ADR
  0048) and in Caderno grifado (ADR 0054).
- `CONTEXT.md`, and the Planned section of `REQUIREMENTS.md` (this change).

## Acceptance

- Each RD row has a test that fails before its change (AGENTS.md: tests first).
- A cache test: the second Learner to open an Article makes no Trainer call.
- A ranking test: a history heavy in Preposição ranks the preposition-dense Article first.
- A source test: an Article Source without a licence is never read, and no stored Article
  exceeds the excerpt cap.
- A screen test: read, answer an Exercise, write, and find the text on the Writing Desk marked
  "É treino".

## Left to the builder

- Which Wikipedia titles or categories seed the candidates, how an arXiv query maps to a topic,
  and a re-read of each licence page before its source ships.
- How the density per category is counted (a Trainer answer or a deterministic count for the
  categories a word list can find), and how often a source is refreshed.
- The corrected version follows ADR 0061: the Writing Desk's notebook shows none, and Leitura's
  own result screen, an Academy screen, shows it as the practice result at `/write` does.
- The Exercise count per Article.

## Open questions

- Whether the CC BY-SA duty on cached Exercises (above) needs more than the notice and link;
  nobody has tested it, and a lawyer's reading would settle it.
- Whether Leitura ranks by Mistake Pattern, which is finer, instead of by Error Category once the
  Academy's home shrinks (ADR 0046, decision 3.2). RD-05 reads Error Categories because Progresso
  shows them.

The outbound requests this spec adds, in the hosted profile too, are recorded in ADR 0062; the
unit that builds the readers must make the hosted Content Security Policy and rate limits (HR-03,
HR-04) cover them.

## Approaches considered

1. **Leitura inside Treino, Exercises cached per Article (chosen).** Reuses the Exercise,
   Attempt and Writing Desk pieces, adds no evaluation path, and a Learner's key pays for an
   Article once.
2. A reading screen of its own. A second place to write a text and get an Evaluation (ADR 0046,
   decision 3.3 merged such places).
3. Generate Exercises per Learner. Fits each Learner but costs a call for each, on their own key.
4. Show the whole Article. Needs a licence the sources do not give, and copies an author's work.
