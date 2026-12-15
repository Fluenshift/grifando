// The hosted profile's robots.txt and sitemap.xml, which Next.js generated for Grifando from
// src/app/robots.ts and src/app/sitemap.ts (74dbb9f), written as the text crawlers read
// (docs/adr/0003, docs/adr/0037), and the tags of its Open Graph card, from
// src/app/opengraph-image.tsx (docs/adr/0040).

// Only public, content-stable routes. Per-Learner pages stay out, and so does /privacy, which
// leads to Configurações at /settings (docs/adr/0046, decision 3.1, #407).
const PUBLIC_PATHS = ["/", "/technical", "/settings"] as const;

/** Grifando's Open Graph card, a static file at the root of the web build (docs/adr/0040). */
export const OG_IMAGE_PATH = "/og-image.png";

/**
 * The web app's manifest and icons, static files at the root of the web build, by their types:
 * the browser installs Grifando from them in either profile (docs/adr/0058, #480).
 */
export const WEB_APP_FILES: Readonly<Record<string, string>> = {
  "/icon-192.png": "image/png",
  "/icon-512.png": "image/png",
  "/icon.svg": "image/svg+xml",
  "/manifest.webmanifest": "application/manifest+json",
};

/**
 * The paths the session gate leaves without a cookie: robots.txt, sitemap.xml and the card, as
 * Grifando's proxy matcher did, and the web app's files, which a browser fetches like assets.
 */
export const SITE_FILE_PATHS: ReadonlySet<string> = new Set([
  "/robots.txt",
  "/sitemap.xml",
  OG_IMAGE_PATH,
  ...Object.keys(WEB_APP_FILES),
]);

const OG_IMAGE_ALT =
  "Grifando — a personal English coach built from your own mistakes";

const escapeAttribute = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

/**
 * The application shell with the tags Next.js wrote for Grifando's Open Graph card, its URL at
 * the public origin, which no build can know (docs/adr/0040). Grifando's Twitter card declared no
 * image, so Next.js filled it from the Open Graph card and wrote its tags in its own order (#265).
 */
export const withLinkPreview =
  (siteUrl: string) =>
  (shell: string): string => {
    const card = `${siteUrl}${OG_IMAGE_PATH}`;
    const tags = (
      [
        ["property", "og:image", card],
        ["property", "og:image:type", "image/png"],
        ["property", "og:image:width", "1200"],
        ["property", "og:image:height", "630"],
        ["property", "og:image:alt", OG_IMAGE_ALT],
        ["name", "twitter:image", card],
        ["name", "twitter:image:alt", OG_IMAGE_ALT],
        ["name", "twitter:image:type", "image/png"],
        ["name", "twitter:image:width", "1200"],
        ["name", "twitter:image:height", "630"],
      ] as const
    )
      .map(
        ([attribute, key, content]) =>
          `<meta ${attribute}="${key}" content="${escapeAttribute(content)}" />\n`
      )
      .join("");
    return shell.replace("</head>", () => `${tags}</head>`);
  };

/** Every crawler may read every path but the API; the rules name the sitemap. */
export const robotsTxt = (siteUrl: string): string =>
  `User-Agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${siteUrl}/sitemap.xml\n`;

/** The public routes at the public origin, in the sitemaps.org format. */
export const sitemapXml = (siteUrl: string): string =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...PUBLIC_PATHS.map(
      (path) => `<url>\n<loc>${siteUrl}${path}</loc>\n</url>`
    ),
    "</urlset>",
    "",
  ].join("\n");
