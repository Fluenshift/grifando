// Leitura's next Article for the Learner (RD-01, RD-05, RD-06, RD-15): by their Findings when an
// unread Article is dense in those categories, else by a topic they choose. It calls no Trainer.
import type {
  ArticleSource,
  NextArticle,
  NextArticleRequest,
} from "@grifando/contract";
import { excerptDensity } from "@grifando/core/article-density";
import { matchesFindings, rankArticles } from "@grifando/core/article-ranking";
import type { CategoryCounts } from "@grifando/core/article-ranking";
import { Effect } from "effect";

import {
  countWorkFindings,
  listArticles,
  listOpenedArticleIds,
} from "./article-repository";
import type { StoredArticle } from "./article-repository";
import { TopicRefresh } from "./topic-refresh";

// The Trainer's density once it wrote one, else what the excerpt itself shows.
const densityOf = ({ article, exercises }: StoredArticle): CategoryCounts =>
  exercises?.density ?? excerptDensity(article.excerpt);

const firstOf = (
  stored: readonly StoredArticle[],
  findingCounts: CategoryCounts,
  doneIds: ReadonlySet<string>
): NextArticle | null => {
  const [id] = rankArticles(
    stored.map((one) => ({ density: densityOf(one), id: one.article.id })),
    findingCounts,
    doneIds
  );
  const first = stored.find(({ article }) => article.id === id);
  return first === undefined
    ? null
    : { article: first.article, status: "article" };
};

export const nextArticle = Effect.fn("NextArticle.nextArticle")(function* ({
  advanced = false,
  skip = [],
  topic,
}: NextArticleRequest) {
  const source: ArticleSource = advanced ? "arxiv" : "wikipedia";
  const doneIds = new Set([...(yield* listOpenedArticleIds()), ...skip]);
  const findingCounts = yield* countWorkFindings();
  const ofSource = (stored: readonly StoredArticle[]) =>
    stored.filter(({ article }) => article.source === source);
  const isUnread = ({ article }: StoredArticle) => !doneIds.has(article.id);

  if (topic === undefined) {
    const matching = ofSource(yield* listArticles()).filter(
      (stored) =>
        isUnread(stored) &&
        matchesFindings({ density: densityOf(stored) }, findingCounts)
    );
    return (
      firstOf(matching, findingCounts, doneIds) ??
      ({ status: "topic-needed" } satisfies NextArticle)
    );
  }

  let stored = ofSource(yield* listArticles(topic));
  if (!stored.some(isUnread)) {
    const sources = yield* TopicRefresh;
    yield* sources.refresh(source, topic);
    stored = ofSource(yield* listArticles(topic));
  }
  // With every Article of the topic read, the Learner gets one of them again, one this visit has
  // not shown yet when there is any.
  return (
    firstOf(
      stored.filter((one) => isUnread(one) || !skip.includes(one.article.id)),
      findingCounts,
      doneIds
    ) ??
    firstOf(stored, findingCounts, doneIds) ??
    ({ status: "empty" } satisfies NextArticle)
  );
});
