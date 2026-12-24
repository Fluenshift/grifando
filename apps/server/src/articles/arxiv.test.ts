// A fake `fetch` with a canned Atom feed stands for export.arxiv.org: no test reaches it.
import { rm } from "node:fs/promises";

import { Effect, Fiber } from "effect";
import type { Layer } from "effect";
import { TestClock } from "effect/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { makeTemporaryDatabase } from "../test/database";
import { listArticles } from "./article-repository";
import type { SourceClient } from "./article-sources";
import {
  ARXIV_QUERIES,
  makePacer,
  readArxivCategory,
  refreshArxiv,
} from "./arxiv";

const entry = (id: string, extra = "") => `
  <entry>
    <id>http://arxiv.org/abs/${id}v2</id>
    <title>  A study of
      caching &amp; more </title>
    <summary>  We study caches. ${extra}</summary>
    <author><name>Ada Lovelace</name></author>
    <author><name>Alan Turing</name></author>
  </entry>`;

const feed = (...entries: string[]) =>
  `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>query</title>${entries.join("")}</feed>`;

const clientWith = (fetch: SourceClient["fetch"]): SourceClient => ({
  fetch,
  userAgent: "Grifando/1.0 (ops@example.org)",
});

const [first] = ARXIV_QUERIES;
if (first === undefined) {
  throw new Error("No query");
}

const reading = (fetch: SourceClient["fetch"]) =>
  Effect.runPromise(readArxivCategory(clientWith(fetch), first, makePacer()));

describe("readArxivCategory", () => {
  it("reads a feed into Articles with the CC0 licence, a link to the abstract page and the topic tags", async () => {
    const articles = await reading(
      vi.fn().mockResolvedValue(new Response(feed(entry("2401.00001"))))
    );

    expect(articles).toEqual([
      {
        author: "Ada Lovelace, Alan Turing",
        excerpt: "We study caches.",
        id: "arxiv:2401.00001",
        licence: {
          name: "CC0 1.0",
          url: "https://creativecommons.org/publicdomain/zero/1.0/",
        },
        source: "arxiv",
        tags: first.tags,
        title: "A study of caching & more",
        url: "https://arxiv.org/abs/2401.00001",
      },
    ]);
  });

  it("asks for one category's newest abstracts and sends nothing else", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(feed(entry("2401.00001"))));
    await reading(fetch);

    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      `https://export.arxiv.org/api/query?search_query=cat:${first.category}&sortBy=submittedDate&sortOrder=descending&max_results=5`,
    ]);
  });

  it("cuts an abstract over the cap and names three authors then et al.", async () => {
    const many = entry("2401.00002", "Word. ".repeat(500)).replace(
      "</entry>",
      "<author><name>C</name></author><author><name>D</name></author></entry>"
    );
    const [article] = await reading(
      vi.fn().mockResolvedValue(new Response(feed(many)))
    );

    expect(article?.excerpt.length).toBeLessThanOrEqual(1200);
    expect(article?.author).toBe("Ada Lovelace, Alan Turing, C et al.");
  });

  it("skips an entry with an unsafe id and fails on a feed with nothing readable", async () => {
    const unsafe = entry("../../etc/passwd");

    await expect(
      reading(vi.fn().mockResolvedValue(new Response(feed(unsafe))))
    ).rejects.toBeTruthy();
    await expect(
      reading(
        vi.fn().mockResolvedValue(new Response("<html>not a feed</html>"))
      )
    ).rejects.toBeTruthy();
  });
});

describe("makePacer", () => {
  it("keeps two calls at least three seconds apart, one at a time", async () => {
    const pacer = makePacer();
    const started: number[] = [];
    const call = Effect.gen(function* () {
      started.push(yield* Effect.clockWith((clock) => clock.currentTimeMillis));
    });
    await Effect.runPromise(
      Effect.gen(function* () {
        const one = yield* Effect.forkChild(pacer.paced(call));
        const two = yield* Effect.forkChild(pacer.paced(call));
        yield* Effect.yieldNow;
        yield* TestClock.adjust("1 second");
        yield* Fiber.join(one);
        expect(started).toHaveLength(1);
        yield* TestClock.adjust("3 seconds");
        yield* Fiber.join(two);
      }).pipe(Effect.provide(TestClock.layer()))
    );

    expect((started[1] ?? 0) - (started[0] ?? 0)).toBeGreaterThanOrEqual(3000);
  });
});

describe("refreshArxiv", () => {
  let database: Awaited<ReturnType<typeof makeTemporaryDatabase>>;

  const run = <A, E>(
    effect: Effect.Effect<A, E, Layer.Success<typeof database.layer>>
  ) => Effect.runPromise(effect.pipe(Effect.provide(database.layer)));

  beforeEach(async () => {
    database = await makeTemporaryDatabase();
  });

  afterEach(async () => {
    await rm(database.directory, { force: true, recursive: true });
  });

  it("stores each readable category, and a malformed feed stores nothing", async () => {
    const pacer = {
      paced: <A, E, R>(request: Effect.Effect<A, E, R>) => request,
    };
    const fetch = vi.fn((url: string) =>
      Promise.resolve(
        url.includes("cat:cs.PL")
          ? new Response("<html>oops</html>")
          : new Response(
              feed(entry(`2401.${url.split("cat:")[1]?.slice(3, 5)}`))
            )
      )
    );

    const result = await run(refreshArxiv(clientWith(fetch), pacer));
    const stored = await run(listArticles());

    expect(result.failed).toBe(1);
    expect(stored).toHaveLength(ARXIV_QUERIES.length - 1);
    expect(stored.every(({ article }) => article.source === "arxiv")).toBe(
      true
    );
  });
});
