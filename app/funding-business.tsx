import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppHeader } from '../src/components/AppHeader';
import { ArticleCard } from '../src/components/ArticleCard';
import { Screen } from '../src/components/Screen';
import { getArticles, getCategories } from '../src/content/wordpress';
import type { TfnArticle, TfnCategory } from '../src/content/types';
import { useAppTheme } from '../src/theme';

const PAGE_SIZE = 10;
const CATEGORY_ORDER = ['funding', 'investment', 'venture capital', 'business', 'ipo', 'fintech', 'startup stories', 'technology', 'artificial intelligence'];
const labelKey = (value: string) => value.trim().toLowerCase();

export default function FundingBusinessScreen() {
  const theme = useAppTheme();
  const router = useRouter();
  const [categories, setCategories] = useState<TfnCategory[]>([]);
  const [selected, setSelected] = useState<TfnCategory | null>(null);
  const [articles, setArticles] = useState<TfnArticle[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();

  const loadCategories = useCallback(async () => {
    const result = await getCategories({ perPage: 100 });
    const relevant = result.items
      .filter((item) => CATEGORY_ORDER.includes(labelKey(item.name)))
      .sort((a, b) => CATEGORY_ORDER.indexOf(labelKey(a.name)) - CATEGORY_ORDER.indexOf(labelKey(b.name)));
    setCategories(relevant);
  }, []);

  const load = useCallback(async (nextPage = 1, refresh = false) => {
    if (refresh) setRefreshing(true);
    else if (nextPage === 1) setLoading(true);
    else setLoadingMore(true);
    setError(undefined);
    try {
      const result = await getArticles({ page: nextPage, perPage: PAGE_SIZE, categoryId: selected?.id, refresh });
      setArticles((current) => nextPage === 1 ? result.items : [...current, ...result.items.filter((item) => !current.some((existing) => existing.id === item.id))]);
      setPage(nextPage);
      setHasMore(result.pagination.hasNextPage);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Funding and business coverage is temporarily unavailable.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, [selected]);

  useEffect(() => { void loadCategories().catch(() => undefined); }, [loadCategories]);
  useEffect(() => { void load(1); }, [load]);

  const intro = useMemo(() => selected ? `Latest TFN coverage filed under ${selected.name}.` : 'Funding rounds, venture capital, startup business and market developments covered by TFN.', [selected]);

  return (
    <Screen scroll={false} padding={false}>
      <AppHeader title="Funding & Business" back />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(1, true)} tintColor={theme.colors.icon} />}>
        <Text style={[styles.eyebrow, { color: theme.colors.brandAccent }]}>THE FOUNDER NATION</Text>
        <Text style={[styles.title, { color: theme.colors.text }]}>Capital, companies & markets</Text>
        <Text style={[styles.subtitle, { color: theme.colors.mutedText }]}>{intro}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: !selected }} onPress={() => setSelected(null)} style={[styles.filter, { backgroundColor: !selected ? theme.colors.text : theme.colors.surface, borderColor: theme.colors.border }]}>
            <Text style={{ color: !selected ? theme.colors.inverseText : theme.colors.text, fontWeight: '700' }}>All coverage</Text>
          </Pressable>
          {categories.map((category) => {
            const active = selected?.id === category.id;
            return <Pressable key={category.id} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setSelected(active ? null : category)} style={[styles.filter, { backgroundColor: active ? theme.colors.text : theme.colors.surface, borderColor: theme.colors.border }]}>
              <Text style={{ color: active ? theme.colors.inverseText : theme.colors.text, fontWeight: '700' }}>{category.name}</Text>
            </Pressable>;
          })}
        </ScrollView>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>{selected?.name ?? 'Latest coverage'}</Text>
          <Text style={[styles.sectionMeta, { color: theme.colors.mutedText }]}>From TFN editorial</Text>
        </View>
        {loading ? <ActivityIndicator style={styles.loader} color={theme.colors.brandAccent} /> : null}
        {error ? <View style={styles.state}><Text style={{ color: theme.colors.mutedText, textAlign: 'center' }}>{error}</Text><Pressable onPress={() => void load(1)}><Text style={[styles.retry, { color: theme.colors.brandAccent }]}>Try again</Text></Pressable></View> : null}
        {!loading && !error && articles.length === 0 ? <Text style={[styles.empty, { color: theme.colors.mutedText }]}>No stories are available in this section right now.</Text> : null}
        {articles.map((article) => <ArticleCard key={article.id} article={article} onPress={() => router.push({ pathname: '/article/[id]', params: { id: String(article.id) } })} />)}
        {loadingMore ? <ActivityIndicator style={styles.loader} color={theme.colors.brandAccent} /> : null}
        {!loading && !error && hasMore ? <Pressable accessibilityRole="button" onPress={() => void load(page + 1)} style={[styles.more, { borderColor: theme.colors.border }]}><Text style={{ color: theme.colors.text, fontWeight: '800' }}>Load more stories</Text></Pressable> : null}
        {!loading && !hasMore && articles.length > 0 ? <Text style={[styles.end, { color: theme.colors.mutedText }]}>You’re all caught up.</Text> : null}
        <Text style={[styles.disclosure, { color: theme.colors.mutedText }]}>This is editorial coverage, not a live funding database or investment recommendation. Funding amounts, stages and investor relationships are shown only where reported in individual TFN stories.</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 36 },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  title: { fontSize: 29, lineHeight: 35, fontWeight: '900', marginTop: 6 },
  subtitle: { fontSize: 14, lineHeight: 21, marginTop: 7 },
  filters: { gap: 8, paddingVertical: 18 },
  filter: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 20, fontWeight: '800' },
  sectionMeta: { fontSize: 11 },
  loader: { marginVertical: 28 },
  state: { paddingVertical: 28, alignItems: 'center' },
  retry: { fontWeight: '800', marginTop: 12 },
  empty: { textAlign: 'center', paddingVertical: 26, lineHeight: 21 },
  more: { alignItems: 'center', padding: 14, borderWidth: 1, borderRadius: 12, marginTop: 4 },
  end: { textAlign: 'center', paddingVertical: 18, fontSize: 12 },
  disclosure: { fontSize: 11, lineHeight: 17, marginTop: 18 },
});
