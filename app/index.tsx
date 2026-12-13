import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../src/lib/supabase';
import { useAuth } from '../src/user/auth';
import { useAppTheme } from '../src/theme';

type OnboardingStatus = 'not_started' | 'completed' | 'skipped';

export default function Index() {
  const theme = useAppTheme();
  const { user, state } = useAuth();
  const [status, setStatus] = useState<OnboardingStatus | null>(null);
  const [profileError, setProfileError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const loadProfile = useCallback(async () => {
    if (!user || !supabase) {
      setStatus(null);
      setProfileError(false);
      return;
    }

    setProfileError(false);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('onboarding_completed, personalization_status')
        .eq('id', user.id)
        .maybeSingle();

      if (error) throw error;
      if (!data?.onboarding_completed) {
        setStatus('not_started');
      } else {
        setStatus((data.personalization_status as OnboardingStatus | null) ?? 'not_started');
      }
    } catch {
      setProfileError(true);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    if (!user || !supabase) {
      setStatus(null);
      setProfileError(false);
      return () => { active = false; };
    }

    const run = async () => {
      setProfileError(false);
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('onboarding_completed, personalization_status')
          .eq('id', user.id)
          .maybeSingle();
        if (!active) return;
        if (error) throw error;
        if (!data?.onboarding_completed) setStatus('not_started');
        else setStatus((data.personalization_status as OnboardingStatus | null) ?? 'not_started');
      } catch {
        if (active) setProfileError(true);
      }
    };

    void run();
    return () => { active = false; };
  }, [user, attempt]);

  if (state === 'loading' || (user && status === null && !profileError)) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <Text style={[styles.logo, { color: theme.colors.text }]}>TFN</Text>
        <ActivityIndicator color={theme.colors.brandAccent} />
        <Text style={[styles.message, { color: theme.colors.mutedText }]}>Getting your experience ready…</Text>
      </View>
    );
  }

  if (profileError) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <Text style={[styles.logo, { color: theme.colors.text }]}>TFN</Text>
        <Text style={[styles.message, { color: theme.colors.mutedText }]}>We couldn’t load your profile.</Text>
        <Pressable accessibilityRole="button" onPress={() => setAttempt((value) => value + 1)} style={[styles.retry, { backgroundColor: theme.colors.text }]}>
          <Text style={{ color: theme.colors.inverseText, fontWeight: '700' }}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  if (user && status === 'not_started') return <Redirect href="/onboarding/profile" />;
  return <Redirect href="/home" />;
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  logo: { fontSize: 34, fontWeight: '800', letterSpacing: 2, marginBottom: 24 },
  message: { fontSize: 14, marginTop: 14, textAlign: 'center' },
  retry: { marginTop: 20, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999 },
});
