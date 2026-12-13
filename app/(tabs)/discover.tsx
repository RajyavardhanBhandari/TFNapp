import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppHeader } from '../../src/components/AppHeader';
import { ArticleCard } from '../../src/components/ArticleCard';
import { Screen } from '../../src/components/Screen';
import { getTrendingContent, type TrendingContent } from '../../src/content/trending';
import { useAppTheme } from '../../src/theme';

export default function DiscoverScreen() {
  const theme = useAppTheme();
  const router = useRouter();
  const [data, setData] = useState<TrendingContent>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true); else setLoading(true);
    setError(undefined);
    try {
      const result = await getTrendingContent();
      setData(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Trending is temporarily unavailable.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const visibleStories = useMemo(() => {
    if (!data || !selectedTopic) return data?.stories ?? [];
    const topic = data.topics.find((item) => `${item.kind}:${item.slug}` === selectedTopic);
    if (!topic) return data.stories;
    return data.stories.filter((article) =>
      topic.kind === 'category'
        ? article.categories.some((item) => item.slug === topic.slug)
        : article.tags.some((item) => item.toLowerCase().replace(/[^a-z0-9]+/g, '-') === topic.slug),
    );
  }, [data, selectedTopic]);

  return (
    <Screen scroll={false} padding={false}>
      <AppHeader title="Discover" />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={theme.colors.icon} />}
      >
        <View style={styles.heading}>
          <View style={styles.headingCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.brandAccent }]}>THE FOUNDER NATION</Text>
            <Text style={[styles.title, { color: theme.colors.text }]}>Trending</Text>
            <Text style={[styles.subtitle, { color: theme.colors.mutedText }]}>Stories and topics gaining momentum across TFN coverage.</Text>
            <Pressable accessibilityRole="button" onPress={() => router.push("/funding-business")} style={{ marginTop: 12, alignSelf: "flex-start", borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 10 }}><Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 13 }}>Explore Funding & Business →</Text></Pressable>
          </View>
          <Pressable accessibilityRole="button" onPress={() => void load(true)}>
            <Text style={[styles.refresh, { color: theme.colors.brandAccent }]}>Refresh</Text>
          </Pressable>
        </View>

        {data?.topics.length ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Rising topics</Text>
            <Text style={[styles.sectionSubtitle, { color: theme.colors.mutedText }]}>Topics with the strongest increase in recent TFN story coverage.</Text>
            <View style={styles.topics}>
              {data.topics.map((topic) => {
                const key = `${topic.kind}:${topic.slug}`;
                const active = selectedTopic === key;
                return (
                  <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: active }}
                    onPress={() => setSelectedTopic(active ? null : key)}
                    style={[styles.topic, { backgroundColor: active ? theme.colors.text : theme.colors.surface, borderColor: active ? theme.colors.text : theme.colors.border }]}>
                    <Text style={[styles.topicName, { color: active ? theme.colors.inverseText : theme.colors.text }]}>{topic.name}</Text>
                    <Text style={[styles.topicMeta, { color: active ? theme.colors.inverseText : theme.colors.mutedText }]}>
                      {topic.momentum > 0 ? `+${topic.momentum}` : topic.momentum === 0 ? 'Steady' : String(topic.momentum)} · {topic.currentStories} stories
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <View style={styles.storyHeading}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>{selectedTopic ? 'Stories in topic' : 'Trending stories'}</Text>
            {selectedTopic ? <Pressable onPress={() => setSelectedTopic(null)}><Text style={[styles.clear, { color: theme.colors.brandAccent }]}>Clear filter</Text></Pressable> : null}
          </View>
          {loading ? <ActivityIndicator style={styles.loader} color={theme.colors.brandAccent} /> : null}
          {error ? (
            <View style={styles.state}>
              <Text style={[styles.stateText, { color: theme.colors.mutedText }]}>{error}</Text>
              <Pressable onPress={() => void load()}><Text style={[styles.retry, { color: theme.colors.brandAccent }]}>Try again</Text></Pressable>
            </View>
          ) : null}
          {!loading && !error && visibleStories.length === 0 ? (
            <Text style={[styles.empty, { color: theme.colors.mutedText }]}>{selectedTopic ? 'No recent stories found for this topic.' : 'No trending stories are available right now.'}</Text>
          ) : null}
          {visibleStories.map((article) => (
            <ArticleCard key={article.id} article={article} onPress={() => router.push({ pathname: '/article/[id]', params: { id: String(article.id) } })} />
          ))}
        </View>

        {data ? (
          <Text style={[styles.disclosure, { color: theme.colors.mutedText }]}>
            Trend signals currently reflect TFN publishing activity across the latest {data.sampleSize} WordPress stories, comparing recent 7-day topic coverage with the previous 7 days. They are not reader-view, share or popularity counts.
          </Text>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 36 },
  heading: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 24 },
  headingCopy: { flex: 1 },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '900', marginTop: 5 },
  subtitle: { fontSize: 14, lineHeight: 21, marginTop: 5 },
  refresh: { fontSize: 13, fontWeight: '800', paddingTop: 5 },
  section: { marginBottom: 26 },
  sectionTitle: { fontSize: 21, lineHeight: 27, fontWeight: '800' },
  sectionSubtitle: { fontSize: 13, lineHeight: 19, marginTop: 4, marginBottom: 13 },
  topics: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  topic: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, minWidth: 105, maxWidth: '100%' },
  topicName: { fontSize: 13, fontWeight: '800' },
  topicMeta: { fontSize: 11, marginTop: 4 },
  storyHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  clear: { fontSize: 12, fontWeight: '800' },
  loader: { marginVertical: 28 },
  state: { paddingVertical: 24, alignItems: 'center' },
  stateText: { fontSize: 14, textAlign: 'center', lineHeight: 21 },
  retry: { fontSize: 13, fontWeight: '800', marginTop: 12 },
  empty: { fontSize: 14, lineHeight: 21, paddingVertical: 20, textAlign: 'center' },
  disclosure: { fontSize: 11, lineHeight: 17, marginTop: 4 },
});
