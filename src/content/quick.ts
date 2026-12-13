import { getArticles } from './wordpress';
import type { TfnArticle } from './types';

export type QuickFeedPage = {
  items: TfnArticle[];
  hasNextPage: boolean;
};

export async function getQuickFeed(page = 1, perPage = 8): Promise<QuickFeedPage> {
  const result = await getArticles({ page, perPage });
  const seen = new Set<number>();
  const items = result.items.filter((article) => {
    if (!article.id || !article.title || seen.has(article.id)) return false;
    seen.add(article.id);
    return true;
  });

  return {
    items,
    hasNextPage: result.pagination.hasNextPage,
  };
}
