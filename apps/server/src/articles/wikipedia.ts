// Wikipedia, the primary Article Source (docs/adr/0062): the page summary of each seed title,
// kept as an excerpt with its credit. The summary carries no licence, so the licence is the
// source's constant, "CC BY-SA 4.0".
import type { Article, TechnicalCategory } from "@grifando/contract";
import { cutExcerpt } from "@grifando/core/article-excerpt";
import { Effect, Schema } from "effect";

import { upsertArticle } from "./article-repository";
import {
  ArticleSourceError,
  readableLicence,
  readSource,
} from "./article-sources";
import type { SourceClient } from "./article-sources";

// Which titles seed the candidates is the builder's choice (spec, "Left to the builder"): one or
// two plain encyclopedic pages for each of the Technical Categories a Learner can pick.
export const WIKIPEDIA_SEEDS: readonly {
  readonly tags: readonly TechnicalCategory[];
  readonly title: string;
}[] = [
  { tags: ["BACKEND"], title: "Representational_state_transfer" },
  { tags: ["BACKEND", "ARCHITECTURE"], title: "Microservices" },
  { tags: ["FRONTEND"], title: "Single-page_application" },
  { tags: ["FRONTEND"], title: "Responsive_web_design" },
  { tags: ["DEVOPS"], title: "Continuous_integration" },
  { tags: ["DEVOPS", "CLOUD"], title: "Infrastructure_as_code" },
  { tags: ["DATABASES"], title: "Database_index" },
  { tags: ["DATABASES"], title: "ACID" },
  { tags: ["CLOUD"], title: "Cloud_computing" },
  { tags: ["ARCHITECTURE"], title: "Software_architecture" },
  { tags: ["ALGORITHMS"], title: "Binary_search" },
  { tags: ["TESTING"], title: "Test-driven_development" },
  { tags: ["GIT"], title: "Git" },
  { tags: ["GITHUB", "CODE_REVIEW"], title: "Code_review" },
  { tags: ["SECURITY"], title: "Transport_Layer_Security" },
  { tags: ["AI"], title: "Machine_learning" },
  { tags: ["SYSTEM_DESIGN"], title: "Load_balancing_(computing)" },
];

const WIKIPEDIA_ORIGIN = "https://en.wikipedia.org";
const AUTHOR = "Wikipedia contributors";

const PageSummary = Schema.Struct({
  content_urls: Schema.Struct({
    desktop: Schema.Struct({ page: Schema.String }),
  }),
  extract: Schema.String,
  title: Schema.String,
  type: Schema.optional(Schema.String),
});

const decode = Schema.decodeUnknownSync(PageSummary);

/** One seed's Article, read from the REST summary endpoint. */
export const readWikipediaArticle = Effect.fn("Wikipedia.readWikipediaArticle")(
  function* (client: SourceClient, seed: (typeof WIKIPEDIA_SEEDS)[number]) {
    const url = `${WIKIPEDIA_ORIGIN}/api/rest_v1/page/summary/${encodeURIComponent(seed.title)}`;
    const licence = yield* readableLicence(client, "wikipedia", url);
    const body = yield* readSource(client, "wikipedia", url);
    const malformed = new ArticleSourceError({
      reason: "malformed",
      source: "wikipedia",
    });
    const summary = yield* Effect.try({
      catch: () => malformed,
      try: () => decode(JSON.parse(body)),
    });
    const excerpt = cutExcerpt(summary.extract);
    // A disambiguation page or an empty extract is no text to read; the link must stay on the host.
    if (
      excerpt === "" ||
      summary.type === "disambiguation" ||
      !summary.content_urls.desktop.page.startsWith(`${WIKIPEDIA_ORIGIN}/`)
    ) {
      return yield* malformed;
    }
    const article: Article = {
      author: AUTHOR,
      excerpt,
      id: `wikipedia:${seed.title}`,
      licence,
      source: "wikipedia",
      tags: seed.tags,
      title: summary.title,
      url: summary.content_urls.desktop.page,
    };
    return article;
  }
);

/**
 * Reads every seed, or those of one topic, one at a time (well under Wikimedia's 200 requests a minute), and stores
 * each Article. A seed that fails is counted and skipped, so a failing source leaves the stored
 * Articles in place (RD-15).
 */
export const refreshWikipedia = Effect.fn("Wikipedia.refreshWikipedia")(
  function* (client: SourceClient, topic?: TechnicalCategory) {
    let stored = 0;
    let failed = 0;
    const seeds = WIKIPEDIA_SEEDS.filter(
      ({ tags }) => topic === undefined || tags.includes(topic)
    );
    for (const seed of seeds) {
      const outcome = yield* Effect.isSuccess(
        readWikipediaArticle(client, seed).pipe(Effect.flatMap(upsertArticle))
      );
      stored += outcome ? 1 : 0;
      failed += outcome ? 0 : 1;
    }
    return { failed, stored };
  }
);
