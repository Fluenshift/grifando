// Caderno grifado's colors and the page's language (docs/adr/0054, docs/adr/0048). Every screen
// draws from these tokens, so a changed value changes the whole product: the test pins the
// values the ADR names.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const read = (relative: string) =>
  readFileSync(path.join(import.meta.dirname, relative), "utf-8");

const COLORS = [
  "--desk: #efe8da;",
  "--paper: #fdfbf6;",
  "--paper-2: #f5efe3;",
  "--ink: #1e1b16;",
  "--ink-2: #4f483e;",
  "--ink-3: #675f53;",
  "--rule: #e2d8c4;",
  "--ruled-line: #c9d8ea;",
  "--margin-red: rgba(200, 60, 50, 0.42);",
  "--highlighter: rgb(255, 222, 74);",
  "--pen: #b8370a;",
  "--pen-blue: #1f4e8c;",
  "--pen-green: #2f6b3f;",
];

describe("Caderno grifado", () => {
  it("defines the colors docs/adr/0054 names", () => {
    const styles = read("../../../packages/ui/src/styles/globals.css");

    expect(COLORS.filter((color) => !styles.includes(color))).toStrictEqual([]);
  });

  it("declares the page in Brazilian Portuguese", () => {
    expect(read("../index.html")).toContain('<html lang="pt-BR">');
  });
});
