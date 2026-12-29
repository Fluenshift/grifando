import type { ArticleSource, TechnicalCategory } from "@grifando/contract";
import { Context, Effect, Layer } from "effect";

import type { SourceClient } from "./article-sources";

export class TopicRefresh extends Context.Service<
  TopicRefresh,
  {
    readonly refresh: (
      source: ArticleSource,
      topic: TechnicalCategory
    ) => Effect.Effect<void>;
  }
>()("server/articles/TopicRefresh") {
  static readonly from = (_client: SourceClient) =>
    Layer.succeed(
      TopicRefresh,
      TopicRefresh.of({ refresh: () => Effect.void })
    );
}
