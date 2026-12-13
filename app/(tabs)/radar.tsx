import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppHeader } from '../../src/components/AppHeader';
import { Screen } from '../../src/components/Screen';
import { ArticleCard } from '../../src/components/ArticleCard';
import { useAppTheme } from '../../src/theme';
import { useAuth } from '../../src/user/auth';
import {
  followRadarInterest, getMyRadarFollows, getRadarStories, RADAR_DISCOVERY_INTERESTS,
  unfollowRadarInterest, type RadarFollow, type RadarStory,
} from '../../src/radar/service';
import type { TfnInterest } from '../../src/user/interests';

export default function RadarScreen() {
  const theme = useAppTheme();
  const router = useRouter();
  const auth = useAuth();
  const [follows, setFollows] = useState<RadarFollow[]>([]);
  const [stories, setStories] = useState<RadarStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('All');

  const refresh = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const nextFollows = await getMyRadarFollows();
      setFollows(nextFollows);
      setStories(await getRadarStories(nextFollows));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load Radar right now.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh, auth.state, auth.user?.id]);

  const followedKeys = useMemo(() => new Set(follows.map((item) => `${item.entity_type}:${item.entity_key}`)), [follows]);
  const visibleStories = filter === 'All' ? stories : stories.filter((item) => item.matchedFollows.includes(filter));

  const toggleFollow = async (interest: TfnInterest) => {
    const key = `${interest.type}:${interest.key}`;
    setBusyKey(key); setError(null);
    try {
      if (followedKeys.has(key)) {
        const existing = follows.find((item) => item.entity_type === interest.type && item.entity_key === interest.key);
        if (existing) await unfollowRadarInterest(existing);
      } else await followRadarInterest(interest);
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update your Radar.'); }
    finally { setBusyKey(null); }
  };

  return <Screen>
    <AppHeader title="Radar" />
    <Text style={[styles.title, { color: theme.colors.text }]}>Your startup radar</Text>
    <Text style={[styles.subtitle, { color: theme.colors.mutedText }]}>Follow the topics and sectors you care about. New TFN stories matching your Radar will appear here.</Text>
    {auth.state === 'unauthenticated' ? <View style={[styles.notice, { backgroundColor: theme.colors.surface }]}>
      <Text style={[styles.noticeText, { color: theme.colors.text }]}>Sign in to build your personal Radar and save your follows.</Text>
      <Pressable onPress={() => router.push('/account')}><Text style={[styles.action, { color: theme.colors.text }]}>Go to account</Text></Pressable>
    </View> : null}
    <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Follow topics & sectors</Text>
    <View style={styles.chips}>
      {RADAR_DISCOVERY_INTERESTS.map((interest) => {
        const key = `${interest.type}:${interest.key}`;
        const selected = followedKeys.has(key);
        return <Pressable key={key} disabled={auth.state !== 'authenticated' || busyKey === key}
          accessibilityRole="button" accessibilityState={{ selected }}
          onPress={() => void toggleFollow(interest)}
          style={[styles.chip, { borderColor: selected ? theme.colors.brandAccent : theme.colors.border, backgroundColor: selected ? theme.colors.surface : theme.colors.background }]}>
          <Text style={[styles.chipText, { color: theme.colors.text }]}>{selected ? '✓ ' : '+ '}{interest.label}</Text>
        </Pressable>;
      })}
    </View>
    <View style={styles.feedHeading}>
      <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Your Radar feed</Text>
      <Text style={[styles.count, { color: theme.colors.mutedText }]}>{stories.length} stories</Text>
    </View>
    {follows.length > 0 ? <View style={styles.filters}>
      {['All', ...follows.map((item) => item.display_name)].map((name) => <Pressable key={name} onPress={() => setFilter(name)}
        style={[styles.filter, { backgroundColor: filter === name ? theme.colors.text : theme.colors.surface }]}>
        <Text style={{ color: filter === name ? theme.colors.inverseText : theme.colors.text, fontSize: 12, fontWeight: '600' }}>{name}</Text>
      </Pressable>)}
    </View> : null}
    {loading ? <ActivityIndicator color={theme.colors.brandAccent} style={styles.loader} /> : null}
    {error ? <Text style={[styles.error, { color: theme.colors.error }]}>{error}</Text> : null}
    {!loading && follows.length === 0 ? <Text style={[styles.empty, { color: theme.colors.mutedText }]}>Start by following a topic or sector above. Your feed will build from TFN's published stories.</Text> : null}
    {!loading && follows.length > 0 && visibleStories.length === 0 ? <Text style={[styles.empty, { color: theme.colors.mutedText }]}>No matching stories found yet. Your Radar will update as TFN publishes relevant coverage.</Text> : null}
    {visibleStories.map((item) => <View key={item.article.id}>
      <Text style={[styles.match, { color: theme.colors.brandAccent }]}>IN {item.matchedFollows.join(' · ').toUpperCase()}</Text>
      <ArticleCard article={item.article} onPress={() => router.push(`/article/${item.article.id}` as never)} />
    </View>)}
  </Screen>;
}

const styles = StyleSheet.create({
  title: { fontSize: 30, fontWeight: '800', marginTop: 20 },
  subtitle: { fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 22 },
  sectionTitle: { fontSize: 17, fontWeight: '800', marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 },
  chip: { borderWidth: 1, borderRadius: 24, paddingHorizontal: 13, paddingVertical: 9 },
  chipText: { fontSize: 13, fontWeight: '600' },
  feedHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { fontSize: 12 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 16 },
  filter: { borderRadius: 18, paddingHorizontal: 11, paddingVertical: 7 },
  loader: { marginVertical: 28 },
  empty: { fontSize: 14, lineHeight: 21, marginVertical: 14 },
  error: { fontSize: 13, marginVertical: 10 },
  match: { fontSize: 10, fontWeight: '800', letterSpacing: 1, marginBottom: 6 },
  notice: { padding: 14, borderRadius: 12, marginBottom: 20, gap: 8 },
  noticeText: { fontSize: 14, lineHeight: 20 },
  action: { fontWeight: '700' },
});
