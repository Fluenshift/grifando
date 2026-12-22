// Who the server says it is to the Article Sources (docs/adr/0062). Wikimedia asks every client
// for a descriptive User-Agent with contact information and may block a generic one.
import { Config, Context, Effect, Layer } from "effect";

const DEFAULT_CONTACT = "https://github.com/Fluenshift/grifando";

export interface ArticleSourceSettings {
  /** A URL or an e-mail address where an operator of a source can reach this server's operator. */
  readonly contact: string;
  readonly userAgent: string;
}

export class ArticleSourceConfig extends Context.Service<
  ArticleSourceConfig,
  ArticleSourceSettings
>()("@grifando/env/ArticleSourceConfig") {
  static readonly layer = Layer.effect(
    ArticleSourceConfig,
    Effect.gen(function* () {
      const contact = yield* Config.NonEmptyString(
        "ARTICLE_SOURCE_CONTACT"
      ).pipe(Config.withDefault(DEFAULT_CONTACT));
      return ArticleSourceConfig.of({
        contact,
        userAgent: `Grifando/1.0 (${contact}) article-reader`,
      });
    })
  );
}
