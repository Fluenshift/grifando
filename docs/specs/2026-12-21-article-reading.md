# Spec: Leitura, reading from current English tech articles

- Status: Draft, 2026-12-21. Answers #494 (idea from Levy, 2026-12-18). Nothing is built.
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
2. **Source.** Open APIs and feeds whose terms allow it; the dev.to public API was the first
   candidate. See "What the sources allow": its terms do not clearly allow excerpts, so the
   fallback is the first source.
3. **Who picks.** The Learner's most frequent Finding categories in Progresso rank the
   candidates; a topic the Learner chooses is the fallback when there is no history.
4. **Vocabulary.** Kept out (ADR 0046). No review cards.
5. **Cost.** The Trainer generates the Exercises once per Article and they are cached per
   Article, shared by Learners. In the hosted profile the call uses the Learner's own key (BYOK,
   ADR 0012); a cache hit costs nothing.

## What the sources allow

Checked on 2026-12-21.

**dev.to** (Forem). Its public API lists published Articles without a key
(`GET https://dev.to/api/articles?tag=webdev&top=7`; reference:
<https://developers.forem.com/api/v1>), and returns title, author, URL, tags and a short
`description`. The documentation page states no terms of use, rate limit or reuse rule.

The site's terms (<https://dev.to/terms>) grant no licence to reuse posts: section 2 limits the
site's materials to "personal, non-commercial transitory viewing only" and forbids to "mirror"
them on another server, section 7 says authors "have rights to share all content that they post",
and nothing addresses excerpts, scraping or the API. The privacy policy (<https://dev.to/privacy>)
says only that posts are public. **Excerpts are therefore not clearly allowed**: each Article
stays its author's copyright, and no blanket licence covers it.

Decision: dev.to is **not** an Article Source until a licence is clear, either from dev.to in
writing or on each Article. Nothing prevents a link to a dev.to Article, so a later unit may use
its API for titles, authors and links only, never for text the Exercises read.

**Fallback, and the first source: RSS or Atom feeds of blogs that publish under a permissive
licence** (CC BY, CC BY-SA, CC0 or MIT-style, stated on the blog). The licence is recorded per
Article Source, with the URL where the blog states it, and a feed without one is never read.
Which feeds is left to the builder, who checks each one's licence the same way; no feed is named
here because none has been checked. Attribution (title, author, link, the licence's name) is
shown with every excerpt, which CC BY asks of a reuse.

## Requirements

New IDs for `docs/product/REQUIREMENTS.md`, range RD:

| ID | Requirement | Profiles |
| --- | --- | --- |
| RD-01 | Treino offers Leitura; it shows one Article at a time as its title, author, a link to the original and an excerpt of at most 1,200 characters. | both |
| RD-02 | Grifando stores and shows no more of an Article than RD-01 lists, and never the whole text. | both |
| RD-03 | Articles come only from Article Sources on a fixed allowlist, each with its licence and the URL that states it. A source without a recorded licence is never read. | both |
| RD-04 | The server reads the allowlisted hosts only and sends them nothing about a Learner. | both |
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

## Where it lands

- `packages/contract`: `Article` (id, source, title, author, url, tags, excerpt, licence) and the
  Leitura requests and responses; an optional `articleId` on the practice-writing request.
- `packages/core`: the ranking of RD-05 as a pure function over category counts, with unit tests.
- `packages/db`: an `articles` table and its Exercises and density, shared across Learners (no
  Learner column; it holds only public text and the Trainer's output), through `pnpm db:generate`.
- `apps/server`: the source readers behind the allowlist (RD-03, RD-04), the Trainer call and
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

- Which feeds are the first Article Sources, each with its licence checked (see above).
- How the density per category is counted (a Trainer answer or a deterministic count for the
  categories a word list can find), and how often a source is refreshed.
- The corrected version follows ADR 0061: the Writing Desk's notebook shows none, and Leitura's
  own result screen, an Academy screen, shows it as the practice result at `/write` does.
- The Exercise count per Article.

## Open questions

- dev.to as a source depends on a licence it does not give today; writing to the dev.to team
  would settle it, and is left to Levy.
- Whether Leitura ranks by Mistake Pattern, which is finer, instead of by Error Category once the
  Academy's home shrinks (ADR 0046, decision 3.2). RD-05 reads Error Categories because Progresso
  shows them.
- Needs its own ADR before the first unit that reads a source: it adds outbound requests the
  product does not make today, in the hosted profile too, and the hosted Content Security Policy
  and rate limits (HR-03, HR-04) must cover them.

## Approaches considered

1. **Leitura inside Treino, Exercises cached per Article (chosen).** Reuses the Exercise,
   Attempt and Writing Desk pieces, adds no evaluation path, and a Learner's key pays for an
   Article once.
2. A reading screen of its own. A second place to write a text and get an Evaluation (ADR 0046,
   decision 3.3 merged such places).
3. Generate Exercises per Learner. Fits each Learner but costs a call for each, on their own key.
4. Show the whole Article. Needs a licence the sources do not give, and copies an author's work.
