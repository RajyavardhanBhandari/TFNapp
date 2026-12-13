import AsyncStorage from '@react-native-async-storage/async-storage';
import { getCached, setCached } from './cache';
import { getArticles, getCategories } from './wordpress';
import { getRecommendedArticles } from './recommendations';
import type { TfnArticle, TfnCategory, TfnPagination } from './types';

const PERSISTENT_HOME_CACHE_KEY = 'tfn:home-content:v2';

export type HomeContent = {
  latest: TfnArticle[];
  featured?: TfnArticle;
  forYou: TfnArticle[];
  funding: TfnArticle[];
  founderStories: TfnArticle[];
  startupStories: TfnArticle[];
  technology: TfnArticle[];
  ai: TfnArticle[];
  categories: TfnCategory[];
  pagination?: TfnPagination;
};

function findCategory(categories: TfnCategory[], slugs: string[], names: string[]): TfnCategory | undefined {
  return categories.find(
    (category) =>
      slugs.includes(category.slug.toLowerCase()) ||
      names.includes(category.name.toLowerCase()),
  );
}

function uniqueArticles(articles: TfnArticle[]): TfnArticle[] {
  const seen = new Set<number>();
  return articles.filter((article) => {
    if (seen.has(article.id)) return false;
    seen.add(article.id);
    return true;
  });
}

function primaryContent(latest: TfnArticle[], page: TfnPagination): HomeContent {
  return {
    latest,
    featured: latest[0],
    forYou: latest.slice(1, 5),
    funding: [],
    founderStories: [],
    startupStories: [],
    technology: [],
    ai: [],
    categories: [],
    pagination: page,
  };
}

/**
 * Loads the content required for the first Home paint.
 * Secondary category sections are deliberately loaded separately so a slow
 * taxonomy or category endpoint cannot block the main feed.
 */
export async function getHomeContent(options: { refresh?: boolean } = {}): Promise<HomeContent> {
  const cacheKey = 'home:content:v2';
  const cached = options.refresh ? undefined : getCached<HomeContent>(cacheKey);
  if (cached) return cached;

  // Render the last successful feed immediately on cold launches while offline
  // or while WordPress is still warming up.
  try {
    const persisted = options.refresh ? null : await AsyncStorage.getItem(PERSISTENT_HOME_CACHE_KEY);
    if (persisted) {
      const parsed = JSON.parse(persisted) as HomeContent;
      if (parsed && Array.isArray(parsed.latest)) {
        setCached(cacheKey, parsed);
        if (parsed.categories?.length) setCached('home:content:v2:enriched', parsed);
        return parsed;
      }
    }
  } catch {
    // A corrupt or unavailable local cache must never block the network feed.
  }

  const latestPage = await getArticles({ page: 1, perPage: 8, refresh: options.refresh });
  const result = primaryContent(uniqueArticles(latestPage.items), latestPage.pagination);
  setCached(cacheKey, result);
  void AsyncStorage.setItem(PERSISTENT_HOME_CACHE_KEY, JSON.stringify(result)).catch(() => undefined);
  return result;
}

/**
 * Enriches an already-rendered Home screen with TFN's editorial sections.
 * Failures here are isolated and never replace the primary feed with an error.
 */
export async function enrichHomeContent(base: HomeContent): Promise<HomeContent> {
  const cacheKey = 'home:content:v2:enriched';
  const cached = getCached<HomeContent>(cacheKey);
  if (cached) {
    let forYou = base.forYou;
    try {
      const personalized = await getRecommendedArticles(4);
      if (personalized?.length) forYou = personalized;
    } catch {
      // Preserve the chronological feed if personalization is unavailable.
    }
    return { ...cached, latest: base.latest, featured: base.featured, forYou, pagination: base.pagination };
  }

  let categories: TfnCategory[] = [];
  try {
    categories = (await getCategories({ perPage: 30 })).items;
  } catch {
    // Category enrichment is optional.
  }

  const fundingCategory = findCategory(categories, ['funding'], ['funding']);
  const founderCategory = findCategory(
    categories,
    ['founder-first', 'founder-stories'],
    ['founder first', 'founder stories'],
  );
  const startupCategory = findCategory(
    categories,
    ['startup-stories'],
    ['startup stories'],
  );
  const technologyCategory = findCategory(categories, ['technology'], ['technology']);
  const aiCategory = findCategory(
    categories,
    ['artificial-intelligence', 'ai-economy'],
    ['artificial intelligence', 'ai economy'],
  );

  const empty = {
    items: [],
    pagination: {
      page: 1,
      perPage: 3,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
    },
  };

  const safeArticles = async (params: Parameters<typeof getArticles>[0]) => {
    try {
      return await getArticles(params);
    } catch {
      return empty;
    }
  };

  const [
    fundingPage,
    founderPage,
    startupPage,
    technologyPage,
    aiPage,
  ] = await Promise.all([
    fundingCategory
      ? safeArticles({ page: 1, perPage: 3, categoryId: fundingCategory.id })
      : Promise.resolve(empty),
    founderCategory
      ? safeArticles({ page: 1, perPage: 3, categoryId: founderCategory.id })
      : Promise.resolve(empty),
    startupCategory
      ? safeArticles({ page: 1, perPage: 3, categoryId: startupCategory.id })
      : Promise.resolve(empty),
    technologyCategory
      ? safeArticles({ page: 1, perPage: 3, categoryId: technologyCategory.id })
      : Promise.resolve(empty),
    aiCategory
      ? safeArticles({ page: 1, perPage: 3, categoryId: aiCategory.id })
      : Promise.resolve(empty),
  ]);

  const result: HomeContent = {
    ...base,
    funding: uniqueArticles(fundingPage.items),
    founderStories: uniqueArticles(founderPage.items),
    startupStories: uniqueArticles(startupPage.items),
    technology: uniqueArticles(technologyPage.items),
    ai: uniqueArticles(aiPage.items),
    categories,
  };

  setCached(cacheKey, result);
  setCached('home:content:v2', result);
  void AsyncStorage.setItem(PERSISTENT_HOME_CACHE_KEY, JSON.stringify(result)).catch(() => undefined);
  return result;
}
