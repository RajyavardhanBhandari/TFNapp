import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppHeader } from '../src/components/AppHeader';
import { ArticleCard } from '../src/components/ArticleCard';
import { Screen } from '../src/components/Screen';
import { getArticlesByIds } from '../src/content/wordpress';
import type { TfnArticle } from '../src/content/types';
import { getSavedArticleRecords, unsaveArticle } from '../src/saved/service';
import { useAppTheme } from '../src/theme';
import { useAuth } from '../src/user/auth';

export default function SavedScreen() {
  const theme = useAppTheme();
  const router = useRouter();
  const auth = useAuth();
  const [articles, setArticles] = useState<TfnArticle[]>([]);
  const [missingIds, setMissingIds] = useState<number[]>([]);
  const missingCount = missingIds.length;
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<number | null>(null);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true); else setLoading(true);
    setError(null);
    try {
      const records = await getSavedArticleRecords();
      const posts = await getArticlesByIds(records.map((record) => record.article_id));
      setArticles(posts);
      const found = new Set(posts.map((post) => post.id));
      setMissingIds(records.map((record) => record.article_id).filter((id) => !found.has(id)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load saved stories.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (auth.state === 'authenticated') void load();
    else if (auth.state === 'unauthenticated') {
      setArticles([]);
      setMissingIds([]);
      setLoading(false);
    }
  }, [auth.state, auth.user?.id, load]);

  async function remove(articleId: number) {
    setRemovingId(articleId);
    try {
      await unsaveArticle(articleId);
      setArticles((current) => current.filter((article) => article.id !== articleId));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove this saved story.');
    } finally {
      setRemovingId(null);
    }
  }

  async function removeUnavailable() {
    if (!missingIds.length) return;
    setRemovingId(-1);
    try {
      await Promise.all(missingIds.map((id) => unsaveArticle(id)));
      setMissingIds([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not clean up unavailable saved stories.');
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <Screen scroll={false}>
      <AppHeader title="Saved Stories" back />
      {auth.state === 'loading' ? <ActivityIndicator style={{ marginTop: 36 }} color={theme.colors.brandAccent} /> : null}
      {auth.state === 'unauthenticated' ? (
        <View style={styles.state}>
          <Text style={[styles.title, { color: theme.colors.text }]}>Your reading list</Text>
          <Text style={[styles.body, { color: theme.colors.mutedText }]}>Sign in to save articles and Quick Reads and access them across your devices.</Text>
          <Pressable onPress={() => router.push('/auth/sign-in')} style={[styles.button, { backgroundColor: theme.colors.text }]}><Text style={{ color: theme.colors.inverseText, fontWeight: '800' }}>Sign in</Text></Pressable>
          <Pressable onPress={() => router.push('/auth/create-account')} style={[styles.secondary, { borderColor: theme.colors.border }]}><Text style={{ color: theme.colors.text, fontWeight: '800' }}>Create account</Text></Pressable>
        </View>
      ) : null}
      {auth.state === 'authenticated' ? (
        <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={theme.colors.icon} />}>
          <View style={styles.heading}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.colors.text }]}>Your reading list</Text>
              <Text style={[styles.body, { color: theme.colors.mutedText }]}>{articles.length} saved {articles.length === 1 ? 'story' : 'stories'}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={() => void load(true)}><Text style={[styles.refresh, { color: theme.colors.brandAccent }]}>Refresh</Text></Pressable>
          </View>
          {loading ? <ActivityIndicator style={{ marginTop: 28 }} color={theme.colors.brandAccent} /> : null}
          {error ? <Text style={[styles.error, { color: theme.colors.error }]}>{error}</Text> : null}
          {!loading && !error && articles.length === 0 ? <Text style={[styles.empty, { color: theme.colors.mutedText }]}>No saved stories yet. Save an article or Quick Read to find it here later.</Text> : null}
          {articles.map((article) => (
            <View key={article.id} style={styles.story}>
              <ArticleCard article={article} variant="compact" onPress={() => router.push({ pathname: '/article/[id]', params: { id: String(article.id) } })} />
              <Pressable disabled={removingId === article.id} onPress={() => void remove(article.id)} style={styles.remove}>
                <Text style={[styles.removeText, { color: theme.colors.error }]}>{removingId === article.id ? 'Removing…' : 'Remove from saved'}</Text>
              </Pressable>
            </View>
          ))}
          {missingCount > 0 ? <View style={styles.unavailable}><Text style={[styles.note, { color: theme.colors.mutedText }]}>{missingCount} saved {missingCount === 1 ? 'story is' : 'stories are'} no longer available on the TFN website.</Text><Pressable disabled={removingId === -1} onPress={() => void removeUnavailable()}><Text style={[styles.removeText, { color: theme.colors.error }]}>{removingId === -1 ? 'Removing…' : 'Remove unavailable stories'}</Text></Pressable></View> : null}
        </ScrollView>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: 640, width: '100%', alignSelf: 'center', paddingHorizontal: 18, paddingBottom: 40 },
  state: { maxWidth: 560, width: '100%', alignSelf: 'center', padding: 22, paddingTop: 64, alignItems: 'center' },
  heading: { flexDirection: 'row', alignItems: 'center', marginTop: 16, marginBottom: 18 },
  title: { fontSize: 27, fontWeight: '900' },
  body: { fontSize: 14, lineHeight: 21, marginTop: 6 },
  refresh: { fontSize: 13, fontWeight: '800' },
  story: { marginBottom: 10 },
  remove: { alignSelf: 'flex-end', paddingHorizontal: 8, paddingVertical: 6, marginTop: -10, marginBottom: 4 },
  removeText: { fontSize: 12, fontWeight: '800' },
  empty: { fontSize: 14, lineHeight: 22, marginTop: 28, textAlign: 'center' },
  error: { fontSize: 13, lineHeight: 19, marginTop: 14 },
  note: { fontSize: 12, lineHeight: 18, marginTop: 14 },
  unavailable: { marginTop: 8, gap: 8 },
  button: { width: '100%', minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  secondary: { width: '100%', minHeight: 50, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
});
