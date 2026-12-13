import { getArticles } from './wordpress';
import type { TfnArticle } from './types';

export type TrendingTopic = {
  name: string;
  slug: string;
  kind: 'category' | 'tag';
  currentStories: number;
  previousStories: number;
  momentum: number;
};

export type TrendingContent = {
  stories: TfnArticle[];
  topics: TrendingTopic[];
  generatedAt: string;
  sampleSize: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const CANDIDATE_LIMIT = 40;
const STORY_LIMIT = 15;
const TOPIC_LIMIT = 12;

function normalized(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/**
 * V1 Trending uses signals the current editorial API actually exposes:
 * publication timestamps, WordPress categories and tags. It deliberately
 * does not label publication volume as reader views or shares.
 */
export async function getTrendingContent(): Promise<TrendingContent> {
  const page = await getArticles({ page: 1, perPage: CANDIDATE_LIMIT, refresh: true });
  const now = Date.now();
  const currentStart = now - 7 * DAY_MS;
  const previousStart = now - 14 * DAY_MS;

  const topicCounts = new Map<string, {
    name: string; slug: string; kind: 'category' | 'tag';
    currentStories: number; previousStories: number;
  }>();

  for (const article of page.items) {
    const published = new Date(article.publishedAt).getTime();
    if (!Number.isFinite(published) || published < previousStart) continue;
    const period = published >= currentStart ? 'currentStories' : 'previousStories';
    const uniqueTerms = new Map<string, { name: string; slug: string; kind: 'category' | 'tag' }>();
    article.categories.forEach((category) => {
      const slug = category.slug || normalized(category.name);
      if (slug) uniqueTerms.set(`category:${slug}`, { name: category.name, slug, kind: 'category' });
    });
    article.tags.forEach((tag) => {
      const slug = normalized(tag);
      if (slug) uniqueTerms.set(`tag:${slug}`, { name: tag, slug, kind: 'tag' });
    });
    uniqueTerms.forEach((term, key) => {
      const item = topicCounts.get(key) ?? { ...term, currentStories: 0, previousStories: 0 };
      item[period] += 1;
      topicCounts.set(key, item);
    });
  }

  const topics = [...topicCounts.values()]
    .filter((item) => item.currentStories > 0)
    .map((item) => ({ ...item, momentum: item.currentStories - item.previousStories }))
    .sort((a, b) =>
      b.momentum - a.momentum ||
      b.currentStories - a.currentStories ||
      a.name.localeCompare(b.name),
    )
    .slice(0, TOPIC_LIMIT);

  const topicVelocity = new Map(topics.map((topic) => [`${topic.kind}:${topic.slug}`, topic.currentStories]));
  const stories = [...page.items]
    .map((article) => {
      const velocity = [
        ...article.categories.map((item) => topicVelocity.get(`category:${item.slug}`) ?? 0),
        ...article.tags.map((item) => topicVelocity.get(`tag:${normalized(item)}`) ?? 0),
      ].reduce((sum, value) => sum + value, 0);
      const published = new Date(article.publishedAt).getTime();
      const ageDays = Number.isFinite(published) ? Math.max(0, (now - published) / DAY_MS) : 30;
      const recencyScore = Math.max(0, 7 - ageDays);
      return { article, score: recencyScore + Math.min(velocity, 10) * 0.35 };
    })
    .sort((a, b) => b.score - a.score || b.article.publishedAt.localeCompare(a.article.publishedAt))
    .slice(0, STORY_LIMIT)
    .map((item) => item.article);

  return {
    stories,
    topics,
    generatedAt: new Date(now).toISOString(),
    sampleSize: page.items.length,
  };
}
