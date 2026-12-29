import { Effect } from "effect";

import { NotFoundError } from "../academy/errors";

export const openArticleFor = Effect.fn("OpenArticle.openArticleFor")(
  (_headers: Headers, _articleId: string) =>
    Effect.fail(new NotFoundError({ resource: "Article" }))
);
