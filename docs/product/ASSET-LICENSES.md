# Bundled asset licenses

QR-08: every bundled font, icon and visual asset has a documented license. The production
bundle contains the font files below, no logos, and three images: the Open Graph card that link
previews load (ADR 0040), the hand-drawn arrow of the Academy's hero note, an inline SVG, and the
provisional icon the browser installs the web app with (ADR 0058).
It makes no third-party runtime request. Old Grifando's three faces are served by the build
itself, latin only (ADR 0009); graphs are CSS.

| Asset | Source | Version | License |
| --- | --- | --- | --- |
| Caveat, latin, weight 700 | [`@fontsource/caveat`](https://github.com/fontsource/font-files) | 5.3.0 | SIL OFL 1.1 |
| Fraunces, latin, weights 600 and 700, and 700 italic | [`@fontsource/fraunces`](https://github.com/fontsource/font-files) | 5.3.0 | SIL OFL 1.1 |
| Inter, latin, weights 400, 500, 600 and 700 | [`@fontsource/inter`](https://github.com/fontsource/font-files) | 5.3.0 | SIL OFL 1.1 |
| Source Serif 4, latin, weights 400 and 600, normal and italic | [`@fontsource/source-serif-4`](https://github.com/fontsource/font-files) | 5.3.1 | SIL OFL 1.1 |
| JetBrains Mono, latin, weights 400 and 500 | [`@fontsource/jetbrains-mono`](https://github.com/fontsource/font-files) | 5.3.0 | SIL OFL 1.1 |
| Interface icons | [`lucide-react`](https://github.com/lucide-icons/lucide) | 1.72.0 | ISC; Feather-derived icons MIT |
| Utility CSS | [`tailwindcss`](https://github.com/tailwindlabs/tailwindcss) | 4.3.5 | MIT |
| Toast component, CSS, embedded status icons | [`sonner`](https://github.com/emilkowalski/sonner) | 2.0.8 | MIT |
| Dialog, popover and button primitives | [`@base-ui/react`](https://github.com/mui/base-ui) | 1.9.0 | MIT |
| Palette, shapes and type scale | Old Grifando's `src/app/globals.css` (ADR 0009), adapted in `packages/ui/src/styles/globals.css` | 74dbb9f | The owners' own work, under `LICENSE` (ADR 0047) |
| Hero note arrow, inline SVG in `apps/web/src/features/academy/hero-note.tsx` | Old Grifando's `src/components/home/HeroNote.tsx` | 74dbb9f | The owners' own work, under `LICENSE` (ADR 0047) |
| Open Graph card, `apps/web/public/og-image.png` | Old Grifando's `src/app/opengraph-image.tsx` (ADR 0040), with the product's name and no glyph (ADR 0045), drawn in Inter Light from its `src/app/fonts/` | 74dbb9f | The card: the owners' own work, under `LICENSE` (ADR 0047). Inter: SIL OFL 1.1, which leaves images made with the font free |
| Provisional web app icon, `apps/web/public/icon.svg`, `icon-192.png` and `icon-512.png` (#480) | Drawn for Grifando in Caderno grifado's palette (ADR 0054): a ruled page, its margin and a highlighted phrase; the PNGs are rasterized from the SVG's rectangles. It stands in until the logo is chosen (#333) | 2026-12-15 | The owners' own work, under `LICENSE` (ADR 0047) |

The third-party assets permit redistribution with their copyright and license notices retained; the owners' own work follows `LICENSE`.

Re-check by walking imports from `apps/web/src/main.tsx`, static files under `apps/web` and
`packages/ui`, and installed dependency license metadata. Test-only and dev-only modules are
not in the bundle.
