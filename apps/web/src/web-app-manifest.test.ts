// Grifando installs as a web app (docs/adr/0058, #480): the page links a manifest that names
// Grifando, opens on its own window at the start page, and lists PNG icons of 192 and 512 pixels,
// which the browser needs to offer the install.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const WEB = path.resolve(import.meta.dirname, "..");
const PUBLIC = path.join(WEB, "public");
const PAPER = "#fdfbf6";

const manifest = (): unknown =>
  JSON.parse(readFileSync(path.join(PUBLIC, "manifest.webmanifest"), "utf-8"));

// A PNG's width and height, from its IHDR chunk.
const pngSize = (file: string) => {
  const bytes = readFileSync(file);
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
};

describe("the web app manifest", () => {
  it("is linked from the page, with the paper color as the theme", () => {
    const page = readFileSync(path.join(WEB, "index.html"), "utf-8");

    expect(page).toContain(
      '<link rel="manifest" href="/manifest.webmanifest" />'
    );
    expect(page).toContain(`<meta name="theme-color" content="${PAPER}" />`);
  });

  it("names Grifando and opens it in its own window at the start page", () => {
    expect(manifest()).toMatchObject({
      background_color: PAPER,
      display: "standalone",
      name: "Grifando",
      scope: "/",
      short_name: "Grifando",
      start_url: "/",
      theme_color: PAPER,
    });
  });

  it.each([192, 512])("lists a %i-pixel PNG icon that exists", (pixels) => {
    const { icons = [] } = manifest() as {
      readonly icons?: readonly unknown[];
    };
    const src = `/icon-${String(pixels)}.png`;

    expect(icons).toContainEqual({
      sizes: `${String(pixels)}x${String(pixels)}`,
      src,
      type: "image/png",
    });
    expect(
      existsSync(path.join(PUBLIC, src)) ? pngSize(path.join(PUBLIC, src)) : []
    ).toStrictEqual([pixels, pixels]);
  });
});
