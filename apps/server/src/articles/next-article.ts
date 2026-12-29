import type { NextArticle, NextArticleRequest } from "@grifando/contract";
import { Effect } from "effect";

export const nextArticle = Effect.fn("NextArticle.nextArticle")(
  (_request: NextArticleRequest) =>
    Effect.succeed<NextArticle>({ status: "empty" })
);
