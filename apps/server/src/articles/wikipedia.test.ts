// A fake `fetch` stands for en.wikipedia.org: no test reaches the real host.
import { rm } from "node:fs/promises";

import { TECHNICAL_CATEGORIES } from "@grifando/contract";
import { Effect, Fiber } from "effect";
import type { Layer } from "effect";
import { TestClock } from "effect/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { makeTemporaryDatabase } from "../test/database";
import { listArticles } from "./article-repository";
import type { SourceClient } from "./article-sources";
import {
  WIKIPEDIA_SEEDS,
  readWikipediaArticle,
  refreshWikipedia,
} from "./wikipedia";

const summary = (title: string, extract = "A short text. Another sentence.") =>
  Response.json({
    content_urls: {
      desktop: { page: `https://en.wikipedia.org/wiki/${title}` },
    },
    extract,
    title: title.replaceAll("_", " "),
    type: "standard",
  });

const clientWith = (fetch: SourceClient["fetch"]): SourceClient => ({
  fetch,
  userAgent: "Grifando/1.0 (ops@example.org)",
});

const [first] = WIKIPEDIA_SEEDS;
if (first === undefined) {
  throw new Error("No seed");
}

const reading = (fetch: SourceClient["fetch"]) =>
  Effect.runPromise(readWikipediaArticle(clientWith(fetch), first));

describe("the seeds", () => {
  it.each(TECHNICAL_CATEGORIES)(
    "give %s from four to eight titles, enough to read and few enough for one burst",
    (category) => {
      const titles = WIKIPEDIA_SEEDS.filter(({ tags }) =>
        tags.includes(category)
      );

      expect(titles.length).toBeGreaterThanOrEqual(4);
      expect(titles.length).toBeLessThanOrEqual(8);
    }
  );

  it("name each title once", () => {
    const titles = WIKIPEDIA_SEEDS.map(({ title }) => title);

    expect(new Set(titles).size).toBe(titles.length);
  });
});

describe("readWikipediaArticle", () => {
  it("reads a seed into an Article with the source's licence and a link to the page", async () => {
    const article = await reading(
      vi.fn().mockResolvedValue(summary(first.title))
    );

    expect(article).toEqual({
      author: "Wikipedia contributors",
      excerpt: "A short text. Another sentence.",
      id: `wikipedia:${first.title}`,
      licence: {
        name: "CC BY-SA 4.0",
        url: "https://creativecommons.org/licenses/by-sa/4.0/",
      },
      source: "wikipedia",
      tags: first.tags,
      title: first.title.replaceAll("_", " "),
      url: `https://en.wikipedia.org/wiki/${first.title}`,
    });
  });

  it("cuts an excerpt over the cap", async () => {
    const article = await reading(
      vi.fn().mockResolvedValue(summary(first.title, "Word. ".repeat(600)))
    );

    expect(article.excerpt.length).toBeLessThanOrEqual(1200);
  });

  it("asks for the summary of the title alone, with no query and nothing else", async () => {
    const fetch = vi.fn().mockResolvedValue(summary(first.title));
    await reading(fetch);

    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      `https://en.wikipedia.org/api/rest_v1/page/summary/${first.title}`,
    ]);
  });

  it("refuses a disambiguation page, an empty extract and a link off the host", async () => {
    const disambiguation = Response.json({
      content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/X" } },
      extract: "X may refer to:",
      title: "X",
      type: "disambiguation",
    });
    const offHost = Response.json({
      content_urls: { desktop: { page: "https://evil.example/wiki/X" } },
      extract: "Text.",
      title: "X",
    });

    await expect(
      reading(vi.fn().mockResolvedValue(disambiguation))
    ).rejects.toBeTruthy();
    await expect(
      reading(vi.fn().mockResolvedValue(summary("X", "  ")))
    ).rejects.toBeTruthy();
    await expect(
      reading(vi.fn().mockResolvedValue(offHost))
    ).rejects.toBeTruthy();
  });
});

describe("refreshWikipedia", () => {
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

  it("leaves the rest for later once the host limits it", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(new Response("", { status: 429 }))
    );

    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const fiber = yield* Effect.forkChild(
          refreshWikipedia(clientWith(fetch), "GIT")
        );
        yield* Effect.yieldNow;
        yield* TestClock.adjust("60 seconds");
        return yield* Fiber.join(fiber);
      }).pipe(Effect.provide([database.layer, TestClock.layer()]))
    );

    expect(result).toEqual({ failed: 1, stored: 0 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("stores each Article, and a failing seed leaves the stored ones in place", async () => {
    const failing = WIKIPEDIA_SEEDS[1]?.title ?? "";
    const fetch = vi.fn((url: string) =>
      Promise.resolve(
        url.endsWith(`/${failing}`)
          ? new Response("", { status: 500 })
          : summary(url.split("/").pop() ?? "")
      )
    );

    const result = await run(refreshWikipedia(clientWith(fetch)));
    const stored = await run(listArticles());

    expect(result).toEqual({ failed: 1, stored: WIKIPEDIA_SEEDS.length - 1 });
    expect(stored).toHaveLength(WIKIPEDIA_SEEDS.length - 1);

    const again = await run(
      refreshWikipedia(
        clientWith(() => Promise.resolve(new Response("", { status: 503 })))
      )
    );
    expect(again.failed).toBe(WIKIPEDIA_SEEDS.length);
    expect(await run(listArticles())).toHaveLength(WIKIPEDIA_SEEDS.length - 1);
  });
});
