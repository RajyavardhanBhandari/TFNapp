import { supabase } from '../lib/supabase';
import { getArticles } from '../content/wordpress';
import type { TfnArticle } from '../content/types';
import { TFN_INTERESTS, type TfnInterest } from '../user/interests';

export type RadarFollow = {
  id: string;
  entity_type: 'company' | 'founder' | 'investor' | 'topic' | 'sector';
  entity_key: string;
  display_name: string;
  source: string;
  created_at: string;
};

export type RadarStory = { article: TfnArticle; matchedFollows: string[] };

export const RADAR_DISCOVERY_INTERESTS = TFN_INTERESTS.filter(
  (interest) => interest.type === 'topic' || interest.type === 'sector',
);

function requireSupabase() {
  if (!supabase) throw new Error('Radar requires account services. Please try again later.');
  return supabase;
}

export async function getMyRadarFollows(): Promise<RadarFollow[]> {
  const client = requireSupabase();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!auth.user) return [];
  const { data, error } = await client.from('user_radar_follows')
    .select('id, entity_type, entity_key, display_name, source, created_at')
    .eq('user_id', auth.user.id)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as RadarFollow[];
}

export async function followRadarInterest(interest: TfnInterest): Promise<void> {
  if (interest.type !== 'topic' && interest.type !== 'sector') {
    throw new Error('Only topic and sector follows are currently available.');
  }
  const client = requireSupabase();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!auth.user) throw new Error('Sign in to follow updates on Radar.');
  const { error } = await client.from('user_radar_follows').upsert({
    user_id: auth.user.id,
    entity_type: interest.type,
    entity_key: interest.key,
    display_name: interest.label,
    source: 'tfn',
  }, { onConflict: 'user_id,entity_type,entity_key', ignoreDuplicates: true });
  if (error) throw error;
}

export async function unfollowRadarInterest(follow: RadarFollow): Promise<void> {
  const client = requireSupabase();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!auth.user) throw new Error('Sign in to manage Radar follows.');
  const { error } = await client.from('user_radar_follows').delete()
    .eq('id', follow.id).eq('user_id', auth.user.id);
  if (error) throw error;
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function matches(article: TfnArticle, follow: RadarFollow): boolean {
  const key = normalize(follow.entity_key.replace(/_/g, ' '));
  const label = normalize(follow.display_name);
  const categoryText = article.categories.map((item) => normalize(item.name)).join(' ');
  const tagText = article.tags.map(normalize).join(' ');
  const searchable = ` ${categoryText} ${tagText} ${normalize(article.title)} ${normalize(article.excerpt)} `;
  return Boolean(key && (searchable.includes(` ${key} `) || searchable.includes(key)))
    || Boolean(label && (searchable.includes(` ${label} `) || searchable.includes(label)));
}

/** Uses the existing WordPress editorial feed; it does not create duplicate content. */
export async function getRadarStories(follows: RadarFollow[], limit = 30): Promise<RadarStory[]> {
  if (!follows.length) return [];
  const page = await getArticles({ page: 1, perPage: 40, refresh: true });
  return page.items.map((article) => ({
    article,
    matchedFollows: follows.filter((follow) => matches(article, follow)).map((follow) => follow.display_name),
  })).filter((item) => item.matchedFollows.length > 0)
    .sort((a, b) => new Date(b.article.publishedAt).getTime() - new Date(a.article.publishedAt).getTime())
    .slice(0, limit);
}
