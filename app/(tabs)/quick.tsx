import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Modal,
  PanResponder,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';

import { AppHeader } from '../../src/components/AppHeader';
import { Screen } from '../../src/components/Screen';
import { getQuickFeed } from '../../src/content/quick';
import type { TfnArticle } from '../../src/content/types';
import { recordQuickSignal, undoQuickSignal } from '../../src/content/signals';
import { useAppTheme } from '../../src/theme';
import { useAuth } from '../../src/user/auth';
import { isArticleSaved, saveArticle, unsaveArticle } from '../../src/saved/service';

const SWIPE_RATIO = 0.22;

type Action = {
  article: TfnArticle;
  signalId?: string;
  direction: 'interested' | 'not_interested';
};

type GestureAction = 'interested' | 'not_interested';

export default function QuickScreen() {
  const theme = useAppTheme();
  const auth = useAuth();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [articles, setArticles] = useState<TfnArticle[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState(false);
  const [lastAction, setLastAction] = useState<Action>();
  const [menuOpen, setMenuOpen] = useState(false);
  const [currentSaved, setCurrentSaved] = useState(false);
  const [savingCurrent, setSavingCurrent] = useState(false);
  const position = useRef(new Animated.ValueXY()).current;
  const threshold = Math.max(75, width * SWIPE_RATIO);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);
      const feed = await getQuickFeed(1, 6);
      setArticles(feed.items);
      setPage(1);
      setHasMore(feed.hasNextPage);
      setIndex(0);
      setLastAction(undefined);
      position.setValue({ x: 0, y: 0 });
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [position]);

  useEffect(() => {
    void load();
  }, [load]);

  const current = articles[index];

  useEffect(() => {
    let active = true;
    if (auth.state !== 'authenticated' || !current) { setCurrentSaved(false); return () => { active = false; }; }
    void isArticleSaved(current.id).then((value) => { if (active) setCurrentSaved(value); }).catch(() => { if (active) setCurrentSaved(false); });
    return () => { active = false; };
  }, [current?.id, auth.state, auth.user?.id]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const feed = await getQuickFeed(nextPage, 6);
      setArticles((existing) => {
        const known = new Set(existing.map((article) => article.id));
        return [...existing, ...feed.items.filter((article) => !known.has(article.id))];
      });
      setPage(nextPage);
      setHasMore(feed.hasNextPage);
    } catch {
      Alert.alert('Could not load more stories', 'Please check your connection and try again.');
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, page]);

  const recordFeedback = useCallback(
    async (type: 'interested' | 'not_interested') => {
      if (!current) return;
      setMenuOpen(false);
      const signalType = type === 'interested' ? 'right_swipe' : 'left_swipe';
      let result: Awaited<ReturnType<typeof recordQuickSignal>>;
      try {
        result = await recordQuickSignal(current.id, signalType);
      } catch {
        result = { recorded: false, reason: 'error' };
      }
      setLastAction({
        article: current,
        signalId: result.recorded ? result.id : undefined,
        direction: type,
      });
      setIndex((value) => Math.min(value + 1, articles.length));
      position.setValue({ x: 0, y: 0 });
      if (!result.recorded) {
        if (result.reason === 'guest') {
          Alert.alert(
            'Sign in to save your preferences',
            'You can browse Quick as a guest, but you need an account to save interested and not interested signals.',
            [
              { text: 'Not now', style: 'cancel' },
              { text: 'Sign in', onPress: () => router.push('/auth/sign-in') },
            ],
          );
        } else if (result.reason === 'not_configured') {
          Alert.alert('Preferences unavailable', 'TFN account services are not configured on this build.');
        } else {
          Alert.alert('Preference not saved', 'Your swipe was shown, but TFN could not save this preference. Please try again later.');
        }
      }
    },
    [articles.length, current, position, router],
  );

  const runGesture = useCallback(
    (action: GestureAction) => {
      if (!current) return;
      setMenuOpen(false);

      const targetX = action === 'interested' ? width * 1.15 : -width * 1.15;
      Animated.timing(position, {
        toValue: { x: targetX, y: 0 },
        duration: 180,
        useNativeDriver: true,
      }).start(() => void recordFeedback(action));
    },
    [current, position, recordFeedback, width],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.max(Math.abs(gesture.dx), Math.abs(gesture.dy)) > 8,
        onPanResponderMove: (_, gesture) => {
          position.setValue({ x: gesture.dx, y: gesture.dy });
        },
        onPanResponderRelease: (_, gesture) => {
          if (Math.abs(gesture.dx) >= threshold && Math.abs(gesture.dx) > Math.abs(gesture.dy)) {
            runGesture(gesture.dx > 0 ? 'interested' : 'not_interested');
            return;
          }
          Animated.spring(position, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: true,
          }).start();
        },
      }),
    [position, runGesture, threshold],
  );

  const undo = async () => {
    if (!lastAction || index === 0) return;
    if (lastAction.signalId) {
      try {
        const undone = await undoQuickSignal(lastAction.signalId);
        if (!undone) {
          Alert.alert('Could not undo', 'TFN could not reverse the saved preference. Please try again.');
          return;
        }
      } catch {
        Alert.alert('Could not undo', 'TFN could not reverse the saved preference. Please try again.');
        return;
      }
    }
    setIndex((value) => value - 1);
    setLastAction(undefined);
    position.setValue({ x: 0, y: 0 });
    setMenuOpen(false);
  };

  const toggleCurrentSaved = async () => {
    if (!current || savingCurrent) return;
    setMenuOpen(false);
    if (auth.state !== 'authenticated') { router.push('/auth/sign-in'); return; }
    setSavingCurrent(true);
    try {
      if (currentSaved) { await unsaveArticle(current.id); setCurrentSaved(false); }
      else { await saveArticle(current.id); setCurrentSaved(true); }
    } catch {
      Alert.alert('Could not update saved stories', 'Please try again in a moment.');
    } finally { setSavingCurrent(false); }
  };

  const shareCurrent = async () => {
    if (!current) return;
    setMenuOpen(false);
    try {
      await Share.share({
        title: current.title,
        message: current.canonicalUrl
          ? `${current.title}\n\n${current.canonicalUrl}`
          : current.title,
        url: current.canonicalUrl,
      });
    } catch {
      // Sharing can be cancelled by the user.
    }
  };

  const interestedOpacity = position.x.interpolate({
    inputRange: [0, threshold],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const notInterestedOpacity = position.x.interpolate({
    inputRange: [-threshold, 0],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const rotate = position.x.interpolate({
    inputRange: [-width, 0, width],
    outputRange: ['-9deg', '0deg', '9deg'],
  });


  return (
    <Screen scroll={false}>
      <AppHeader title="Quick" />

      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={[styles.heading, { color: theme.colors.text }]}>
            Discover faster.
          </Text>
          <Text style={[styles.subheading, { color: theme.colors.mutedText }]}>
            {articles.length
              ? `${Math.min(index + 1, articles.length)} of ${articles.length} stories`
              : 'Swipe to navigate and react'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quick actions"
          hitSlop={8}
          onPress={() => setMenuOpen(true)}
          style={[styles.menuButton, { borderColor: theme.colors.border }]}
        >
          <Text style={[styles.menuDots, { color: theme.colors.text }]}>⋮</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.icon} />
          <Text style={{ color: theme.colors.mutedText }}>Loading TFN stories…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[styles.stateTitle, { color: theme.colors.text }]}>Unable to load Quick</Text>
          <Text style={{ color: theme.colors.mutedText }}>Check your connection and try again.</Text>
          <Pressable onPress={() => void load()} style={[styles.button, { backgroundColor: theme.colors.text }]}>
            <Text style={{ color: theme.colors.inverseText }}>Retry</Text>
          </Pressable>
        </View>
      ) : !current ? (
        <View style={styles.center}>
          <Text style={[styles.stateTitle, { color: theme.colors.text }]}>You’re all caught up.</Text>
          <Text style={{ color: theme.colors.mutedText }}>{hasMore ? 'Load the next batch of stories to keep discovering.' : 'You have reached the end of the available stories.'}</Text>
          {hasMore ? (
            <Pressable disabled={loadingMore} onPress={() => void loadMore()} style={[styles.button, { backgroundColor: theme.colors.text, opacity: loadingMore ? 0.65 : 1 }]}>
              <Text style={{ color: theme.colors.inverseText }}>{loadingMore ? 'Loading…' : 'Load more stories'}</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => void load()} style={[styles.button, { backgroundColor: theme.colors.text }]}>
              <Text style={{ color: theme.colors.inverseText }}>Refresh stories</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <>
          <View style={styles.gestureHint}>
            <Text style={[styles.hint, { color: theme.colors.mutedText }]}>
              ← Not interested · Right → Interested · Tap to read
            </Text>
          </View>

          <View style={styles.stack}>
            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
                styles.backCard,
              ]}
            >
              <Text style={{ color: theme.colors.mutedText }}>Next story</Text>
            </View>

            <Animated.View
              {...panResponder.panHandlers}
              style={[
                styles.card,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
                {
                  transform: [
                    { translateX: position.x },
                    { translateY: position.y },
                    { rotate },
                  ],
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open story"
                onPress={() => {
                  void recordQuickSignal(current.id, 'article_opened').catch(() => undefined);
                  router.push({
                    pathname: '/article/[id]',
                    params: { id: String(current.id) },
                  });
                }}
                style={styles.cardPress}
              >
                {current.featuredImage?.url ? (
                  <Image
                    source={{ uri: current.featuredImage.cardUrl ?? current.featuredImage.url }}
                    accessibilityLabel={current.featuredImage.alt || current.title}
                    resizeMode="cover"
                    style={styles.image}
                  />
                ) : (
                  <View style={[styles.image, { backgroundColor: theme.colors.border }]} />
                )}

                <View style={styles.cardCopy}>
                  <Text style={[styles.category, { color: theme.colors.mutedText }]}>
                    {current.categories[0]?.name || 'TFN'}
                  </Text>
                  <Text style={[styles.title, { color: theme.colors.text }]}>{current.title}</Text>
                  {current.excerpt ? (
                    <Text numberOfLines={3} style={[styles.excerpt, { color: theme.colors.mutedText }]}>
                      {current.excerpt}
                    </Text>
                  ) : null}
                  <Text style={[styles.read, { color: theme.colors.text }]}>Tap to read full story →</Text>
                </View>
              </Pressable>

              <Animated.View pointerEvents="none" style={[styles.feedback, styles.feedbackNext, { opacity: interestedOpacity }]}>
                <Text style={[styles.feedbackText, { color: theme.colors.inverseText, backgroundColor: theme.colors.text }]}>INTERESTED</Text>
              </Animated.View>
              <Animated.View pointerEvents="none" style={[styles.feedback, styles.feedbackPrevious, { opacity: notInterestedOpacity }]}>
                <Text style={[styles.feedbackText, { color: theme.colors.inverseText, backgroundColor: theme.colors.text }]}>NOT INTERESTED</Text>
              </Animated.View>
            </Animated.View>
          </View>
          <View style={styles.accessibleActions}>
            <Pressable accessibilityRole="button" accessibilityLabel="Not interested in this story" onPress={() => runGesture('not_interested')} style={[styles.actionButton, { borderColor: theme.colors.border }]}>
              <Text style={[styles.actionText, { color: theme.colors.text }]}>Not interested</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Interested in this story" onPress={() => runGesture('interested')} style={[styles.actionButton, { backgroundColor: theme.colors.text }]}>
              <Text style={[styles.actionText, { color: theme.colors.inverseText }]}>Interested</Text>
            </Pressable>
          </View>
        </>
      )}

      <Modal transparent visible={menuOpen} animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setMenuOpen(false)}>
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={[styles.menu, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
          >
            <View style={styles.menuTitleRow}>
              <Text style={[styles.menuTitle, { color: theme.colors.text }]}>Quick actions</Text>
              <Pressable onPress={() => setMenuOpen(false)} accessibilityLabel="Close menu">
                <Text style={[styles.close, { color: theme.colors.mutedText }]}>×</Text>
              </Pressable>
            </View>

            <Pressable style={styles.menuItem} onPress={() => void recordFeedback('interested')}>
              <Text style={[styles.menuItemTitle, { color: theme.colors.text }]}>Interested</Text>
              <Text style={[styles.menuItemBody, { color: theme.colors.mutedText }]}>Save this signal for personalization and move on</Text>
            </Pressable>

            <Pressable style={styles.menuItem} onPress={() => void recordFeedback('not_interested')}>
              <Text style={[styles.menuItemTitle, { color: theme.colors.text }]}>Not interested</Text>
              <Text style={[styles.menuItemBody, { color: theme.colors.mutedText }]}>Tell TFN you want less of this type of story</Text>
            </Pressable>

            <Pressable style={styles.menuItem} onPress={() => void toggleCurrentSaved()}>
              <Text style={[styles.menuItemTitle, { color: theme.colors.text }]}>{savingCurrent ? "Saving…" : currentSaved ? "Remove saved story" : "Save story"}</Text>
              <Text style={[styles.menuItemBody, { color: theme.colors.mutedText }]}>Keep this Quick Read in your Saved Stories.</Text>
            </Pressable>

            <Pressable style={styles.menuItem} onPress={() => void shareCurrent()}>
              <Text style={[styles.menuItemTitle, { color: theme.colors.text }]}>Share story</Text>
              <Text style={[styles.menuItemBody, { color: theme.colors.mutedText }]}>Share the article outside TFN</Text>
            </Pressable>

            {lastAction ? (
              <Pressable style={styles.menuItem} onPress={() => void undo()}>
                <Text style={[styles.menuItemTitle, { color: theme.colors.text }]}>Undo last reaction</Text>
              </Pressable>
            ) : null}

            <Pressable style={styles.menuItem} onPress={() => { setMenuOpen(false); void load(); }}>
              <Text style={[styles.menuItemTitle, { color: theme.colors.text }]}>Refresh Quick</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginTop: 12, marginBottom: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerCopy: { flex: 1 },
  heading: { fontSize: 30, fontWeight: '900' },
  subheading: { marginTop: 5, fontSize: 13 },
  menuButton: { width: 42, height: 42, borderWidth: StyleSheet.hairlineWidth, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  menuDots: { fontSize: 26, lineHeight: 28, fontWeight: '800' },
  gestureHint: { alignItems: 'center', marginBottom: 8 },
  hint: { fontSize: 11, textAlign: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  stateTitle: { fontSize: 20, fontWeight: '800' },
  button: { marginTop: 18, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999 },
  stack: { flex: 1, minHeight: 0, justifyContent: 'center', marginBottom: 10 },
  card: { width: '100%', borderWidth: StyleSheet.hairlineWidth, borderRadius: 20, overflow: 'hidden', position: 'absolute', left: 0, right: 0 },
  backCard: { top: 8, bottom: -8, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 14 },
  cardPress: { width: '100%' },
  image: { width: '100%', height: 300, backgroundColor: '#222' },
  cardCopy: { padding: 18, paddingBottom: 20 },
  category: { fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8 },
  title: { fontSize: 25, lineHeight: 31, fontWeight: '900', marginTop: 8 },
  excerpt: { fontSize: 14, lineHeight: 20, marginTop: 10 },
  read: { fontSize: 13, fontWeight: '800', marginTop: 14 },
  feedback: { position: 'absolute', zIndex: 3 },
  feedbackNext: { right: 18, top: 18 },
  feedbackPrevious: { left: 18, top: 18 },
  accessibleActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  actionButton: { flex: 1, minHeight: 46, borderWidth: StyleSheet.hairlineWidth, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  actionText: { fontSize: 13, fontWeight: '800' },
  feedbackText: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, fontSize: 12, fontWeight: '900', letterSpacing: 0.7 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end', padding: 16 },
  menu: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 20, padding: 8, maxHeight: '78%' },
  menuTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6 },
  menuTitle: { fontSize: 18, fontWeight: '900' },
  close: { fontSize: 28, lineHeight: 28 },
  menuItem: { paddingHorizontal: 12, paddingVertical: 13, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(127,127,127,0.18)' },
  menuItemTitle: { fontSize: 15, fontWeight: '800' },
  menuItemBody: { fontSize: 12, lineHeight: 17, marginTop: 3 },
});
