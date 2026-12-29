// Reads an Article Source for one topic, when Leitura has nothing unread stored for it
// (docs/adr/0062). A topic is read at most once in a while, however many Learners ask for it, so
// the sources see a handful of requests and a failing one is left alone.
import type { ArticleSource, TechnicalCategory } from "@grifando/contract";
import type { Database, DatabaseError } from "@grifando/db";
import { ArticleSourceConfig } from "@grifando/env";
import { Clock, Context, Effect, Layer } from "effect";
import * as Semaphore from "effect/Semaphore";

import type { SourceClient } from "./article-sources";
import { arxivPacer, refreshArxiv } from "./arxiv";
import { refreshWikipedia } from "./wikipedia";

const HOUR_MILLISECONDS = 60 * 60 * 1000;
// arXiv lists new abstracts daily, and a Wikipedia summary changes rarely.
const AFTER_SUCCESS_MILLISECONDS = 24 * HOUR_MILLISECONDS;
const AFTER_FAILURE_MILLISECONDS = 5 * 60 * 1000;

export class TopicRefresh extends Context.Service<
  TopicRefresh,
  {
    /** Stores what the source gives for the topic; a source that fails stores nothing. */
    readonly refresh: (
      source: ArticleSource,
      topic: TechnicalCategory
    ) => Effect.Effect<void, DatabaseError, Database>;
  }
>()("server/articles/TopicRefresh") {
  static readonly from = (client: SourceClient) =>
    Layer.sync(TopicRefresh, () => {
      // One read of a topic at a time: a second Learner who asks for it waits for the first one's,
      // and a slow source holds back no other topic. arXiv's pacer keeps its requests apart.
      const locks = new Map<string, Semaphore.Semaphore>();
      const nextReadAt = new Map<string, number>();
      return TopicRefresh.of({
        refresh: Effect.fn("TopicRefresh.refresh")(function* (source, topic) {
          const key = `${source}:${topic}`;
          const lock = locks.get(key) ?? Semaphore.makeUnsafe(1);
          locks.set(key, lock);
          yield* lock.withPermits(1)(
            Effect.gen(function* () {
              const now = yield* Clock.currentTimeMillis;
              if (now < (nextReadAt.get(key) ?? 0)) {
                return;
              }
              const { failed } =
                source === "arxiv"
                  ? yield* refreshArxiv(client, arxivPacer, topic)
                  : yield* refreshWikipedia(client, topic);
              nextReadAt.set(
                key,
                now +
                  (failed === 0
                    ? AFTER_SUCCESS_MILLISECONDS
                    : AFTER_FAILURE_MILLISECONDS)
              );
            })
          );
        }),
      });
    });

  static readonly layer = Layer.unwrap(
    Effect.gen(function* () {
      const { userAgent } = yield* ArticleSourceConfig;
      return TopicRefresh.from({
        fetch: (url, init) => fetch(url, init),
        userAgent,
      });
    })
  );
}
