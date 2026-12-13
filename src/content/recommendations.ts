import { supabase } from '../lib/supabase';
import { getArticles } from './wordpress';
import type { TfnArticle } from './types';

type SignalType = 'right_swipe' | 'left_swipe' | 'article_opened';
type Interest = { interest_type: 'topic' | 'sector' | 'category'; interest_key: string };
type Signal = { content_id: number; signal_type: SignalType; created_at: string };

export type RecommendationReason = 'interest_match' | 'positive_feedback' | 'recently_published' | 'latest_fallback';
export type ScoredArticle = { article: TfnArticle; score: number; reasons: RecommendationReason[] };

const SIGNAL_WEIGHTS: Record<SignalType, number> = {
  right_swipe: 8,
  article_opened: 2,
  left_swipe: -12,
};
const INTEREST_MATCH_WEIGHT = 6;
const MAX_CANDIDATES = 40;
const SIGNAL_LOOKBACK_DAYS = 90;

function normalize(value: string): string {
  return value.toLowerCase().replace(/&/g, ' and ').replace(/[_-]+/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

function interestMatches(article: TfnArticle, interest: Interest): boolean {
  const key = normalize(interest.interest_key);
  const values = [
    ...article.categories.flatMap((category) => [category.slug, category.name]),
    ...article.tags,
    article.title,
    article.excerpt,
  ].map(normalize);

  if (!key) return false;
  if (values.some((value) => value === key || value.includes(key) || key.includes(value) && value.length > 3)) return true;

  // Editorial vocabulary aliases connect onboarding choices to common WordPress terms.
  const aliases: Record<string, string[]> = {
    artificial_intelligence: ['artificial intelligence', 'ai', 'ai economy', 'generative ai'],
    venture_capital: ['venture capital', 'vc', 'venture'],
    founder_stories: ['founder', 'founders', 'founder first', 'founder stories'],
    startup_news: ['startup', 'startups', 'startup news'],
    deeptech: ['deep tech', 'deeptech'],
    d2c: ['direct to consumer', 'd2c'],
    creator_economy: ['creator', 'creators', 'creator economy'],
  };
  const candidates = aliases[interest.interest_key] ?? [];
  return candidates.some((alias) => values.some((value) => value === alias || value.includes(alias)));
}

/**
 * Deterministic, explainable V1 ranking. Weights are intentionally centralized
 * so they can be tuned from measured product outcomes without changing UI code.
 */
export function scoreArticles(
  articles: TfnArticle[],
  interests: Interest[],
  signals: Signal[],
  now = Date.now(),
): ScoredArticle[] {
  const signalScores = new Map<number, number>();
  const positiveIds = new Set<number>();
  const latestSignal = new Map<number, Signal>();
  for (const signal of signals) {
    const previous = latestSignal.get(signal.content_id);
    if (!previous || new Date(signal.created_at).getTime() > new Date(previous.created_at).getTime()) latestSignal.set(signal.content_id, signal);
    const ageDays = Math.max(0, (now - new Date(signal.created_at).getTime()) / 86_400_000);
    if (!Number.isFinite(ageDays) || ageDays > SIGNAL_LOOKBACK_DAYS) continue;
    const recencyDecay = Math.max(0.25, 1 - ageDays / SIGNAL_LOOKBACK_DAYS);
    const weighted = SIGNAL_WEIGHTS[signal.signal_type] * recencyDecay;
    signalScores.set(signal.content_id, (signalScores.get(signal.content_id) ?? 0) + weighted);
    if (signal.signal_type === 'right_swipe' || signal.signal_type === 'article_opened') positiveIds.add(signal.content_id);
  }

  return articles.filter((article) => latestSignal.get(article.id)?.signal_type !== 'left_swipe').map((article) => {
    let score = 0;
    const reasons: RecommendationReason[] = [];
    const matched = interests.some((interest) => interestMatches(article, interest));
    if (matched) {
      score += INTEREST_MATCH_WEIGHT;
      reasons.push('interest_match');
    }
    const behaviorScore = signalScores.get(article.id) ?? 0;
    if (behaviorScore) score += behaviorScore;
    if (positiveIds.has(article.id) && behaviorScore > 0) reasons.push('positive_feedback');

    const publishedAt = new Date(article.publishedAt).getTime();
    if (Number.isFinite(publishedAt)) {
      const ageDays = Math.max(0, (now - publishedAt) / 86_400_000);
      score += Math.max(0, 2 - ageDays / 7);
      if (ageDays <= 7) reasons.push('recently_published');
    }
    return { article, score, reasons };
  }).sort((a, b) => b.score - a.score
    || new Date(b.article.publishedAt).getTime() - new Date(a.article.publishedAt).getTime()
    || b.article.id - a.article.id);
}

/**
 * Returns a personalized Home candidate set only when the user has explicitly
 * enabled personalization. Guests and opted-out users receive no profile or
 * behavioral data access and continue to see the chronological feed.
 */
export async function getRecommendedArticles(limit = 4): Promise<TfnArticle[] | null> {
  if (!supabase) return null;
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return null;
  const userId = authData.user.id;

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('personalization_consent')
    .eq('id', userId)
    .maybeSingle();
  if (profileError || profile?.personalization_consent !== true) return null;

  const since = new Date(Date.now() - SIGNAL_LOOKBACK_DAYS * 86_400_000).toISOString();
  const [interestResult, signalResult, articleResult] = await Promise.all([
    supabase.from('user_interests').select('interest_type, interest_key').eq('user_id', userId),
    supabase.from('user_content_signals')
      .select('content_id, signal_type, created_at')
      .eq('user_id', userId)
      .eq('is_active', true)
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(200),
    getArticles({ page: 1, perPage: MAX_CANDIDATES, refresh: true }),
  ]);

  if (interestResult.error || signalResult.error) return null;
  const ranked = scoreArticles(
    articleResult.items,
    (interestResult.data ?? []) as Interest[],
    (signalResult.data ?? []) as Signal[],
  );
  return ranked.slice(0, Math.max(0, limit)).map((item) => item.article);
}
