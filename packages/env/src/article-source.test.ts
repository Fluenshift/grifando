import { ConfigProvider, Effect, Layer } from "effect";
import { describe, expect, it } from "vitest";

import { ArticleSourceConfig } from "./article-source";

const settings = (env: Record<string, string>) =>
  Effect.runSync(
    Effect.provide(
      ArticleSourceConfig,
      ArticleSourceConfig.layer.pipe(
        Layer.provide(ConfigProvider.layer(ConfigProvider.fromEnvRecord(env)))
      )
    )
  );

describe("ArticleSourceConfig", () => {
  it("names the operator's contact in the User-Agent", () => {
    expect(
      settings({ ARTICLE_SOURCE_CONTACT: "ops@example.org" }).userAgent
    ).toBe("Grifando/1.0 (ops@example.org) article-reader");
  });

  it("falls back to the project page when none is set", () => {
    expect(settings({ ARTICLE_SOURCE_CONTACT: "" }).contact).toBe(
      "https://github.com/Fluenshift/grifando"
    );
  });
});
