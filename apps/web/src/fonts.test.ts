// Caderno grifado's type (docs/adr/0054): five OFL faces, latin only, at the weights its screens
// use. The application's styles import them from @fontsource, so the build serves them itself
// and no page asks another origin for a font (#275).
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const FACES = [
  "@fontsource/caveat/latin-700.css",
  "@fontsource/fraunces/latin-600.css",
  "@fontsource/fraunces/latin-700.css",
  "@fontsource/fraunces/latin-700-italic.css",
  "@fontsource/inter/latin-400.css",
  "@fontsource/inter/latin-500.css",
  "@fontsource/inter/latin-600.css",
  "@fontsource/inter/latin-700.css",
  "@fontsource/jetbrains-mono/latin-400.css",
  "@fontsource/jetbrains-mono/latin-500.css",
  "@fontsource/source-serif-4/latin-400.css",
  "@fontsource/source-serif-4/latin-400-italic.css",
  "@fontsource/source-serif-4/latin-600.css",
  "@fontsource/source-serif-4/latin-600-italic.css",
];

const read = (relative: string) =>
  readFileSync(path.join(import.meta.dirname, relative), "utf-8");

describe("bundled type", () => {
  it("imports Caderno grifado's five faces at their weights and styles, latin only", () => {
    const imported = Array.from(
      read("index.css").matchAll(/@import "(?<face>@fontsource\/[^"]+)";/gu),
      (match) => match.groups?.["face"]
    );

    expect(imported).toStrictEqual(FACES);
    expect(
      FACES.filter(
        (face) =>
          !existsSync(path.join(import.meta.dirname, "../node_modules", face))
      )
    ).toStrictEqual([]);
  });

  it("writes the hand note in the red pen", () => {
    expect(read("../../../packages/ui/src/styles/globals.css")).toContain(
      ".hand-note {\n  font-family: var(--font-pen);\n  font-weight: 700;\n  color: var(--pen);\n  transform: rotate(-3deg);\n}"
    );
  });
});
