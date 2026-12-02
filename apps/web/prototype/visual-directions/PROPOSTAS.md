# Propostas: every visual proposal of #333, and how to add one

Jhefferson compares these proposals, picks one or the parts of several, and keeps improving them
(#333). Levy and his agent build on top of them with proposals of their own. Every proposal
stays: on 2026-11-28 Jhefferson decided that proposals only grow, so each round adds beside the
others and nothing shown on #333 disappears from this branch (#379).

## The rule

1. **Add, beside the others.** A new direction takes the next free letter (F, G, and so on): its
   own `<letter>-<name>.css` and `<letter>-<name>.js`, registered in `window.VARIANTS` under its
   letter, two lines in `index.html`, its letter in the list of directions at the top of
   `capture.mjs`, and screenshots in `screenshots/` named with its letter.
2. **A variant is a new proposal.** To change an existing direction, copy its files under the
   next free letter and change the copy. The direction it starts from keeps its files exactly as
   they are.
3. **Keep every proposal as it is.** A session deletes, renames or rewrites none of another
   proposal's files or screenshots, nor anything in `rodada-1/`. The shared files (`shared.js`,
   `data.js`, `proto.css`, `index.html` and `capture.mjs`) change only by adding, and every
   proposal still renders as its screenshots show.
4. **Show it on #333.** Post each new proposal there with its screenshots, as the rounds so far
   did, and add it to the table below.

A direction ruled out stays too: B, Terminal, left the running in Jhefferson's first round of
decisions and lives on in `rodada-1/`.

## The proposals

| Proposal | Where | Shown on #333 |
| --- | --- | --- |
| A, Caderno: a notebook page, corrections in red pen | `a-caderno.*`; wide layout with `&layout=wide` | Round 1 (in `rodada-1/`), round 2, wide layouts |
| B, Terminal: a dark developer tool, Findings as lint problems | `rodada-1/b-terminal.*` | Round 1; ruled out, kept |
| C, Coach: a friendly coach, one Finding at a time | `c-coach.*`; wide layout with `&layout=wide` | Round 1 (in `rodada-1/`), round 2, wide layouts |
| D, Console: a dense work tool with an inspector | `d-console.*` | Round 1 (in `rodada-1/`), round 2 |
| E, Contraste: high contrast, a signal color and shape per Error Category | `e-contraste.*`; wide layout with `&layout=wide` | Round 2, wide layouts |
| F, Caderno revisto: A with a thin binding, a sans interface, C's Exercise feedback and D's category-by-day table on graph paper | `f-caderno-revisto.*`; wide layout with `&layout=wide` | Round 3 |
| G, Grifo: A's highlighter and red pen on a clean white page, each correction written above its error | `g-grifo.*`; one layout that fills a desktop screen and stacks on a phone | Round 3 |
| H, Caderno grifado: F with what Levy's vote for G asked for: each correction written above its error, Novo texto above the notebook, and Progress on one wide sheet | `h-caderno-grifado.*`; wide layout with `&layout=wide` | Round 4 |

`rodada-1/` is round 1 as it was first shown, in English, with its own copies of the shared files:
A, B, C and D on three screens (Writing Desk, Progress, Academy home). The branch's top level is
round 2 onward, in Brazilian Portuguese (ADR 0048), on four screens and a phone layout.

## Serving them

```sh
python3 -m http.server 5333 --bind 127.0.0.1 --directory apps/web/prototype/visual-directions
```

- Round 2 onward: http://127.0.0.1:5333/?variant=A&screen=desk, with `screen` one of `desk`,
  `progress`, `academy` or `practice`, and `&layout=wide` for a wide layout. The arrow keys switch
  the direction, the keys 1 to 4 the screen, and L the layout.
- Round 1: http://127.0.0.1:5333/rodada-1/?variant=B&screen=desk, with `variant` A to D and
  `screen` one of `desk`, `progress` or `academy`.
- Screenshots: `node apps/web/prototype/visual-directions/capture.mjs` (its header lists the
  options), which reads the top level only.
