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

// Which titles seed the candidates is the builder's choice (spec, "Left to the builder"): plain
// encyclopedic pages, four to six for each Technical Category. A topic is read in one burst, and
// Wikipedia answered 429 after about eleven requests in a row, so a topic stays below that.
export const WIKIPEDIA_SEEDS: readonly {
  readonly tags: readonly TechnicalCategory[];
  readonly title: string;
}[] = [
  { tags: ["BACKEND"], title: "REST" },
  { tags: ["BACKEND", "ARCHITECTURE"], title: "Microservices" },
  { tags: ["BACKEND"], title: "Web_server" },
  { tags: ["BACKEND", "SYSTEM_DESIGN"], title: "Message_queue" },
  { tags: ["BACKEND", "SYSTEM_DESIGN"], title: "Cache_(computing)" },
  { tags: ["BACKEND"], title: "Remote_procedure_call" },
  { tags: ["FRONTEND"], title: "Single-page_application" },
  { tags: ["FRONTEND"], title: "Responsive_web_design" },
  { tags: ["FRONTEND"], title: "Web_accessibility" },
  { tags: ["FRONTEND"], title: "Document_Object_Model" },
  { tags: ["FRONTEND"], title: "Progressive_enhancement" },
  { tags: ["FRONTEND"], title: "Server-side_scripting" },
  { tags: ["DEVOPS"], title: "Continuous_integration" },
  { tags: ["DEVOPS", "CLOUD"], title: "Infrastructure_as_code" },
  { tags: ["DEVOPS"], title: "DevOps" },
  { tags: ["DEVOPS"], title: "Continuous_delivery" },
  { tags: ["DEVOPS"], title: "Site_reliability_engineering" },
  { tags: ["DEVOPS"], title: "Feature_toggle" },
  { tags: ["DATABASES"], title: "Database_index" },
  { tags: ["DATABASES"], title: "ACID" },
  { tags: ["DATABASES"], title: "Database_normalization" },
  { tags: ["DATABASES"], title: "NoSQL" },
  { tags: ["DATABASES"], title: "Database_transaction" },
  { tags: ["DATABASES", "SYSTEM_DESIGN"], title: "Replication_(computing)" },
  { tags: ["CLOUD"], title: "Cloud_computing" },
  { tags: ["CLOUD"], title: "Serverless_computing" },
  { tags: ["CLOUD"], title: "Virtual_machine" },
  { tags: ["CLOUD"], title: "Containerization_(computing)" },
  { tags: ["ARCHITECTURE"], title: "Software_architecture" },
  { tags: ["ARCHITECTURE"], title: "Event-driven_architecture" },
  { tags: ["ARCHITECTURE"], title: "Domain-driven_design" },
  { tags: ["ARCHITECTURE"], title: "Technical_debt" },
  { tags: ["ARCHITECTURE"], title: "Coupling_(computer_programming)" },
  { tags: ["ALGORITHMS"], title: "Binary_search" },
  { tags: ["ALGORITHMS"], title: "Hash_table" },
  { tags: ["ALGORITHMS"], title: "Quicksort" },
  { tags: ["ALGORITHMS"], title: "Big_O_notation" },
  { tags: ["ALGORITHMS"], title: "Dijkstra's_algorithm" },
  { tags: ["TESTING"], title: "Test-driven_development" },
  { tags: ["TESTING"], title: "Integration_testing" },
  { tags: ["TESTING"], title: "Software_regression" },
  { tags: ["TESTING"], title: "Code_coverage" },
  { tags: ["TESTING"], title: "Fuzzing" },
  { tags: ["GIT"], title: "Git" },
  { tags: ["GIT"], title: "Version_control" },
  { tags: ["GIT"], title: "Distributed_version_control" },
  { tags: ["GIT"], title: "Merge_(version_control)" },
  { tags: ["GIT"], title: "Branching_(version_control)" },
  { tags: ["GITHUB", "CODE_REVIEW"], title: "Code_review" },
  { tags: ["GITHUB"], title: "GitHub" },
  { tags: ["GITHUB"], title: "Open-source_software" },
  { tags: ["GITHUB"], title: "Fork_(software_development)" },
  { tags: ["GITHUB"], title: "Bug_tracking_system" },
  { tags: ["CODE_REVIEW"], title: "Pair_programming" },
  { tags: ["CODE_REVIEW"], title: "Code_refactoring" },
  { tags: ["CODE_REVIEW"], title: "Static_program_analysis" },
  { tags: ["SECURITY"], title: "Transport_Layer_Security" },
  { tags: ["SECURITY"], title: "SQL_injection" },
  { tags: ["SECURITY"], title: "Cross-site_scripting" },
  { tags: ["SECURITY"], title: "Multi-factor_authentication" },
  { tags: ["SECURITY"], title: "Public-key_cryptography" },
  { tags: ["AI"], title: "Machine_learning" },
  { tags: ["AI"], title: "Large_language_model" },
  { tags: ["AI"], title: "Overfitting" },
  { tags: ["AI"], title: "Reinforcement_learning" },
  { tags: ["SYSTEM_DESIGN"], title: "Load_balancing_(computing)" },
  { tags: ["SYSTEM_DESIGN"], title: "Content_delivery_network" },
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
 * Reads every seed, or those of one topic, one at a time, and stores
 * each Article. A seed that fails is counted and skipped, and a host that limits the server ends the read, so a failing source leaves the stored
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
      const outcome = yield* Effect.result(
        readWikipediaArticle(client, seed).pipe(Effect.flatMap(upsertArticle))
      );
      if (outcome._tag === "Success") {
        stored += 1;
        continue;
      }
      failed += 1;
      // The next seed would be refused too, after another wait.
      if (
        outcome.failure._tag === "ArticleSourceError" &&
        outcome.failure.reason === "rate-limited"
      ) {
        break;
      }
    }
    return { failed, stored };
  }
);
