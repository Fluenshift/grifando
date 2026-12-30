// The Article Sources Leitura reads, and the one way the server reaches them (docs/adr/0062):
// a fixed allowlist of hosts, each with its licence and the page that states it; HTTPS only; a
// descriptive User-Agent; a timeout that covers the body; one wait on a 429. Nothing about a Learner goes out: a
// request names an article or a query only.
import type { ArticleLicence, ArticleSource } from "@grifando/contract";
import { Duration, Effect, Schema } from "effect";

export class ArticleSourceError extends Schema.TaggedError<
  ArticleSourceError,
  { readonly brand: unique symbol }
>()("ArticleSourceError", {
  reason: Schema.Literals([
    "host-not-allowed",
    "no-licence",
    "unavailable",
    "timeout",
    "malformed",
    "rate-limited",
  ]),
  source: Schema.String,
}) {}

export interface SourceEntry {
  readonly host: string;
  /** Null when no licence is recorded: such a source is never read (RD-03). */
  readonly licence: ArticleLicence | null;
  /** The page that states the licence, read on 2026-12-21. */
  readonly licenceStatedAt: string;
}

export type SourceRegistry = Readonly<Record<ArticleSource, SourceEntry>>;

export const ARTICLE_SOURCE_REGISTRY: SourceRegistry = {
  arxiv: {
    host: "export.arxiv.org",
    licence: {
      name: "CC0 1.0",
      url: "https://creativecommons.org/publicdomain/zero/1.0/",
    },
    licenceStatedAt: "https://info.arxiv.org/help/api/tou.html",
  },
  wikipedia: {
    host: "en.wikipedia.org",
    licence: {
      name: "CC BY-SA 4.0",
      url: "https://creativecommons.org/licenses/by-sa/4.0/",
    },
    licenceStatedAt:
      "https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use",
  },
};

/** What the server needs to reach a source; `fetch` is injected so tests never go out. */
export interface SourceClient {
  readonly fetch: (url: string, init: RequestInit) => Promise<Response>;
  readonly registry?: SourceRegistry;
  readonly timeout?: Duration.Input;
  readonly userAgent: string;
}

const DEFAULT_TIMEOUT: Duration.Input = "10 seconds";
// Wikimedia: wait the Retry-After of a 429, five seconds at least.
const MIN_RETRY_SECONDS = 5;
const MAX_RETRY_SECONDS = 60;

const retryAfterSeconds = (headers: Headers): number => {
  const asked = Number(headers.get("retry-after"));
  return Math.min(
    MAX_RETRY_SECONDS,
    Math.max(MIN_RETRY_SECONDS, Number.isFinite(asked) ? asked : 0)
  );
};

/** The licence of a source that may be read, or the reason it may not, before any request. */
export const readableLicence = (
  client: SourceClient,
  source: ArticleSource,
  url: string
): Effect.Effect<ArticleLicence, ArticleSourceError> => {
  const entry = (client.registry ?? ARTICLE_SOURCE_REGISTRY)[source];
  const target = URL.canParse(url) ? new URL(url) : null;
  if (
    target === null ||
    target.protocol !== "https:" ||
    target.hostname !== entry.host
  ) {
    return Effect.fail(
      new ArticleSourceError({ reason: "host-not-allowed", source })
    );
  }
  return entry.licence === null
    ? Effect.fail(new ArticleSourceError({ reason: "no-licence", source }))
    : Effect.succeed(entry.licence);
};

const attempt = (client: SourceClient, source: ArticleSource, url: string) =>
  Effect.tryPromise({
    catch: () => new ArticleSourceError({ reason: "unavailable", source }),
    // Interrupting the Effect aborts the request.
    try: async (signal) => {
      const response = await client.fetch(url, {
        headers: {
          "api-user-agent": client.userAgent,
          "user-agent": client.userAgent,
        },
        redirect: "error",
        signal,
      });
      const { headers, ok, status } = response;
      return { body: ok ? await response.text() : "", headers, ok, status };
    },
  }).pipe(
    Effect.timeoutOrElse({
      duration: client.timeout ?? DEFAULT_TIMEOUT,
      orElse: () =>
        Effect.fail(new ArticleSourceError({ reason: "timeout", source })),
    })
  );

/** The body of a GET to an allowlisted host, as text. */
export const readSource = Effect.fn("ArticleSources.readSource")(function* (
  client: SourceClient,
  source: ArticleSource,
  url: string
) {
  yield* readableLicence(client, source, url);
  let answer = yield* attempt(client, source, url);
  if (answer.status === 429) {
    yield* Effect.sleep(Duration.seconds(retryAfterSeconds(answer.headers)));
    answer = yield* attempt(client, source, url);
  }
  if (!answer.ok) {
    return yield* new ArticleSourceError({
      reason: answer.status === 429 ? "rate-limited" : "unavailable",
      source,
    });
  }
  return answer.body;
});
