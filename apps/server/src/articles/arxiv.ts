// arXiv abstracts, the secondary Article Source and Leitura's "avançado" choice (docs/adr/0062).
// Only the abstract is kept, never an e-print. Descriptive metadata is CC0 1.0, and the feed has
// no licence element, so the licence is the source's constant.
import type { Article, TechnicalCategory } from "@grifando/contract";
import { cutExcerpt } from "@grifando/core/article-excerpt";
import { Clock, Effect } from "effect";
import * as Semaphore from "effect/Semaphore";

import { upsertArticle } from "./article-repository";
import {
  ArticleSourceError,
  readableLicence,
  readSource,
} from "./article-sources";
import type { SourceClient } from "./article-sources";

// How an arXiv category maps to Leitura's topics (the builder's choice, spec "Left to the
// builder"): a category feeds every topic it names.
export const ARXIV_QUERIES: readonly {
  readonly category: string;
  readonly tags: readonly TechnicalCategory[];
}[] = [
  { category: "cs.SE", tags: ["ARCHITECTURE", "TESTING", "CODE_REVIEW"] },
  { category: "cs.PL", tags: ["BACKEND"] },
  { category: "cs.DC", tags: ["CLOUD", "DEVOPS", "SYSTEM_DESIGN"] },
  { category: "cs.DB", tags: ["DATABASES"] },
  { category: "cs.CR", tags: ["SECURITY"] },
  { category: "cs.LG", tags: ["AI"] },
];

const RESULTS_PER_QUERY = 5;
const MAX_NAMED_AUTHORS = 3;
const MIN_GAP_MILLIS = 3000;

/** Runs arXiv requests one at a time, at least three seconds apart (arXiv's API terms). */
export interface Pacer {
  readonly paced: <A, E, R>(
    request: Effect.Effect<A, E, R>
  ) => Effect.Effect<A, E, R>;
}

export const makePacer = (): Pacer => {
  const lock = Semaphore.makeUnsafe(1);
  let lastEndedAt: number | null = null;
  return {
    paced: (request) =>
      lock.withPermits(1)(
        Effect.gen(function* () {
          const now = yield* Clock.currentTimeMillis;
          if (lastEndedAt !== null && now - lastEndedAt < MIN_GAP_MILLIS) {
            yield* Effect.sleep(MIN_GAP_MILLIS - (now - lastEndedAt));
          }
          return yield* request.pipe(
            Effect.ensuring(
              Effect.gen(function* () {
                lastEndedAt = yield* Clock.currentTimeMillis;
              })
            )
          );
        })
      ),
  };
};

// One pacer for the whole server: the limit is across every call this process makes.
export const arxivPacer = makePacer();

const ENTITIES: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&apos;": "'",
  "&gt;": ">",
  "&lt;": "<",
  "&quot;": '"',
};

const text = (xml: string, tag: string): string | null => {
  const found = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "u").exec(xml);
  return found?.[1] === undefined
    ? null
    : found[1]
        .replaceAll(
          /&(?:amp|apos|gt|lt|quot);/gu,
          (entity) => ENTITIES[entity] ?? entity
        )
        .replaceAll(/\s+/gu, " ")
        .trim();
};

const ABSTRACT_ID = /^[\w.-]+(?:\/[\w.-]+)?$/u;

// shortcut: a regular-expression reader for arXiv's flat Atom feed; replace it with an XML parser
// if the feed ever nests what it reads here.
const toArticle = (
  entry: string,
  tags: readonly TechnicalCategory[],
  licence: Article["licence"]
): Article | null => {
  const idUrl = text(entry, "id") ?? "";
  const tail = idUrl.split("/abs/")[1]?.replace(/v\d+$/u, "") ?? "";
  const title = text(entry, "title");
  const summary = text(entry, "summary");
  const names = [
    ...entry.matchAll(/<author>(?<body>[\s\S]*?)<\/author>/gu),
  ].flatMap((found) => {
    const name = text(found.groups?.body ?? "", "name");
    return name === null || name === "" ? [] : [name];
  });
  if (!ABSTRACT_ID.test(tail) || !title || !summary || names.length === 0) {
    return null;
  }
  const excerpt = cutExcerpt(summary);
  return {
    author:
      names.length > MAX_NAMED_AUTHORS
        ? `${names.slice(0, MAX_NAMED_AUTHORS).join(", ")} et al.`
        : names.join(", "),
    excerpt,
    id: `arxiv:${tail}`,
    licence,
    source: "arxiv",
    tags,
    title,
    url: `https://arxiv.org/abs/${tail}`,
  };
};

/** The Articles of one category's newest abstracts. A feed with none readable is malformed. */
export const readArxivCategory = Effect.fn("Arxiv.readArxivCategory")(
  function* (
    client: SourceClient,
    query: (typeof ARXIV_QUERIES)[number],
    pacer: Pacer = arxivPacer
  ) {
    const url = `https://export.arxiv.org/api/query?search_query=cat:${query.category}&sortBy=submittedDate&sortOrder=descending&max_results=${RESULTS_PER_QUERY}`;
    const licence = yield* readableLicence(client, "arxiv", url);
    const feed = yield* pacer.paced(readSource(client, "arxiv", url));
    const articles = [
      ...feed.matchAll(/<entry>(?<body>[\s\S]*?)<\/entry>/gu),
    ].flatMap((found) => {
      const article = toArticle(found.groups?.body ?? "", query.tags, licence);
      return article === null ? [] : [article];
    });
    if (articles.length === 0) {
      return yield* new ArticleSourceError({
        reason: "malformed",
        source: "arxiv",
      });
    }
    return articles;
  }
);

/** Stores the abstracts of each category, or of those that feed one topic; a failing category is counted and leaves what is stored. */
export const refreshArxiv = Effect.fn("Arxiv.refreshArxiv")(function* (
  client: SourceClient,
  pacer: Pacer = arxivPacer,
  topic?: TechnicalCategory
) {
  let stored = 0;
  let failed = 0;
  const queries = ARXIV_QUERIES.filter(
    ({ tags }) => topic === undefined || tags.includes(topic)
  );
  for (const query of queries) {
    const read = yield* Effect.result(readArxivCategory(client, query, pacer));
    if (read._tag === "Failure") {
      failed += 1;
    } else {
      for (const article of read.success) {
        yield* upsertArticle(article);
        stored += 1;
      }
    }
  }
  return { failed, stored };
});
