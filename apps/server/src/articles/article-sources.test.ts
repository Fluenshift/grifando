// The fake `fetch` stands for the hosts: no test reaches a real one.
import { Cause, Effect, Exit, Fiber } from "effect";
import { TestClock } from "effect/testing";
import { describe, expect, it, vi } from "vitest";

import { ARTICLE_SOURCE_REGISTRY, readSource } from "./article-sources";
import type { ArticleSourceError, SourceClient } from "./article-sources";

const WIKI = "https://en.wikipedia.org/api/rest_v1/page/summary/Git";

const clientWith = (
  fetch: SourceClient["fetch"],
  extra: Partial<SourceClient> = {}
): SourceClient => ({
  fetch,
  userAgent: "Grifando/1.0 (ops@example.org)",
  ...extra,
});

const reasonOf = <A>(exit: Exit.Exit<A, ArticleSourceError>) =>
  Exit.isFailure(exit)
    ? (Cause.squash(exit.cause) as ArticleSourceError).reason
    : "ok";

describe("readSource", () => {
  it("refuses a host outside the allowlist before any request leaves", async () => {
    const fetch = vi.fn();
    const exit = await Effect.runPromiseExit(
      readSource(clientWith(fetch), "wikipedia", "https://dev.to/api/articles")
    );

    expect(reasonOf(exit)).toBe("host-not-allowed");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("refuses a source's own host over plain HTTP", async () => {
    const fetch = vi.fn();
    const exit = await Effect.runPromiseExit(
      readSource(clientWith(fetch), "wikipedia", WIKI.replace("https", "http"))
    );

    expect(reasonOf(exit)).toBe("host-not-allowed");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("refuses the other source's host", async () => {
    const fetch = vi.fn();
    const exit = await Effect.runPromiseExit(
      readSource(clientWith(fetch), "arxiv", WIKI)
    );

    expect(reasonOf(exit)).toBe("host-not-allowed");
  });

  it("never reads a source without a recorded licence", async () => {
    const fetch = vi.fn();
    const registry = {
      ...ARTICLE_SOURCE_REGISTRY,
      wikipedia: { ...ARTICLE_SOURCE_REGISTRY.wikipedia, licence: null },
    };
    const exit = await Effect.runPromiseExit(
      readSource(clientWith(fetch, { registry }), "wikipedia", WIKI)
    );

    expect(reasonOf(exit)).toBe("no-licence");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("sends the descriptive User-Agent and no other header, and follows no redirect", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response("{}"));
    await Effect.runPromise(readSource(clientWith(fetch), "wikipedia", WIKI));

    expect(fetch).toHaveBeenCalledWith(
      WIKI,
      expect.objectContaining({
        headers: {
          "api-user-agent": "Grifando/1.0 (ops@example.org)",
          "user-agent": "Grifando/1.0 (ops@example.org)",
        },
        redirect: "error",
      })
    );
  });

  it("fails with a timeout when the host never answers, and aborts the request", async () => {
    let signal: AbortSignal | undefined;
    const fetch = vi.fn((_url: string, init: RequestInit) => {
      signal = init.signal ?? undefined;
      return Promise.withResolvers<Response>().promise;
    });
    const exit = await Effect.runPromise(
      Effect.gen(function* () {
        const fiber = yield* Effect.forkChild(
          readSource(
            clientWith(fetch, { timeout: "2 seconds" }),
            "wikipedia",
            WIKI
          )
        );
        yield* Effect.yieldNow;
        yield* TestClock.adjust("3 seconds");
        return yield* Effect.exit(Fiber.join(fiber));
      }).pipe(Effect.provide(TestClock.layer()))
    );

    expect(reasonOf(exit)).toBe("timeout");
    expect(signal?.aborted).toBe(true);
  });

  it("times out on a body that never ends", async () => {
    const exit = await Effect.runPromise(
      Effect.gen(function* () {
        const fiber = yield* Effect.forkChild(
          readSource(
            clientWith(() =>
              Promise.resolve(new Response(new ReadableStream()))
            ),
            "wikipedia",
            WIKI
          )
        );
        yield* Effect.yieldNow;
        yield* TestClock.adjust("11 seconds");
        return fiber.pollUnsafe();
      }).pipe(Effect.provide(TestClock.layer()))
    );

    expect(exit === undefined ? "still reading" : reasonOf(exit)).toBe(
      "timeout"
    );
  });

  it("says a host that keeps answering 429 is limiting it", async () => {
    const exit = await Effect.runPromise(
      Effect.gen(function* () {
        const fiber = yield* Effect.forkChild(
          readSource(
            clientWith(() =>
              Promise.resolve(new Response("", { status: 429 }))
            ),
            "wikipedia",
            WIKI
          )
        );
        yield* Effect.yieldNow;
        yield* TestClock.adjust("6 seconds");
        return yield* Effect.exit(Fiber.join(fiber));
      }).pipe(Effect.provide(TestClock.layer()))
    );

    expect(reasonOf(exit)).toBe("rate-limited");
  });

  it("waits the Retry-After of a 429, five seconds at least, then reads again", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("", { headers: { "retry-after": "2" }, status: 429 })
      )
      .mockResolvedValueOnce(new Response("body"));
    const text = await Effect.runPromise(
      Effect.gen(function* () {
        const fiber = yield* Effect.forkChild(
          readSource(clientWith(fetch), "wikipedia", WIKI)
        );
        yield* Effect.yieldNow;
        yield* TestClock.adjust("4 seconds");
        expect(fetch).toHaveBeenCalledTimes(1);
        yield* TestClock.adjust("2 seconds");
        return yield* Fiber.join(fiber);
      }).pipe(Effect.provide(TestClock.layer()))
    );

    expect(text).toBe("body");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("fails as unavailable on an error status", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response("", { status: 500 }));
    const exit = await Effect.runPromiseExit(
      readSource(clientWith(fetch), "wikipedia", WIKI)
    );

    expect(reasonOf(exit)).toBe("unavailable");
  });
});
