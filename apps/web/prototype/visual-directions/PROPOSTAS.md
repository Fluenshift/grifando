# Propostas: the visual direction Jhefferson chose for #333

On 2026-12-02 Jhefferson chose **H, Caderno grifado**, in its wide layout, which fills the
screen, and asked for the other proposals to leave this branch. Small corrections come later, as
he checks each screen and element of the product. Until then this branch is the reference for the
units that build H in `apps/web`.

## H, Caderno grifado

A copy of F, Caderno revisto, with what Levy's vote for G asked for:

- An open notebook with a thin binding stitched in red thread: the Learner's text on the left
  page, the corrections on the right page.
- Each Finding highlighted in yellow, its correction written in red pen right above it, between
  the ruled lines; the notes on the right page repeat it with the explanation.
- Novo texto on a strip of paper above the notebook, first on the Writing Desk.
- Progress on one wide sheet: the figures in a row, the trend beside the Text Kinds, then the
  category-by-day table across the whole sheet.
- The serif (Fraunces) for headings, a serif (Source Serif 4) for English, a sans (Inter) for the
  interface in Portuguese, Caveat for the pen, JetBrains Mono for code.
- No Mastery Level and no Recall on screen.

Its files are `h-caderno-grifado.css` and `h-caderno-grifado.js`, beside the shared helpers
(`shared.js`, `data.js`, `proto.css`), and its screenshots are in `screenshots/`.
`GLOSSARIO.md` lists the Portuguese word for each term a Learner sees.

## The other proposals

A to G, and round 1 with B, live in this branch's history: commit `6b28809` is the last one that
holds every proposal, and the screenshots linked from #333 point at their own commits, so they
keep working.

## Serving H

```sh
python3 -m http.server 5333 --bind 127.0.0.1 --directory apps/web/prototype/visual-directions
```

- http://127.0.0.1:5333/?variant=H&screen=desk&layout=wide, with `screen` one of `desk`,
  `progress`, `academy` or `practice`. The keys 1 to 4 switch the screen, and L the layout.
- Screenshots and checks: `node apps/web/prototype/visual-directions/capture.mjs` (its header
  lists the options).
