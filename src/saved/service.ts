import { supabase } from '../lib/supabase';

export type SavedArticleRecord = { article_id: number; created_at: string };

async function requireUser() {
  if (!supabase) throw new Error('Account services are not configured.');
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error('Sign in to save stories to your account.');
  return data.user;
}

export async function isArticleSaved(articleId: number): Promise<boolean> {
  const user = await requireUser();
  const { data, error } = await supabase!.from('saved_articles')
    .select('id').eq('user_id', user.id).eq('article_id', articleId).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

export async function saveArticle(articleId: number): Promise<void> {
  if (!Number.isSafeInteger(articleId) || articleId <= 0) throw new Error('Invalid article.');
  const user = await requireUser();
  const { error } = await supabase!.from('saved_articles').upsert(
    { user_id: user.id, article_id: articleId },
    { onConflict: 'user_id,article_id', ignoreDuplicates: true },
  );
  if (error) throw error;
}

export async function unsaveArticle(articleId: number): Promise<void> {
  const user = await requireUser();
  const { error } = await supabase!.from('saved_articles')
    .delete().eq('user_id', user.id).eq('article_id', articleId);
  if (error) throw error;
}

export async function getSavedArticleRecords(limit = 100): Promise<SavedArticleRecord[]> {
  const user = await requireUser();
  const { data, error } = await supabase!.from('saved_articles')
    .select('article_id,created_at').eq('user_id', user.id)
    .order('created_at', { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []) as SavedArticleRecord[];
}
