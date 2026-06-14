import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, Animated, Easing } from 'react-native';

import { getListingStatus } from '../api/client';
import PrimaryButton from '../components/PrimaryButton';
import ErrorBanner from '../components/ErrorBanner';
import SimulatedDataTag from '../components/SimulatedDataTag';
import colors from '../theme/colors';
import { spacing, font } from '../theme/spacing';

const POLL_INTERVAL_MS = 1000;
const MAX_ATTEMPTS = 10; // ~10s ceiling
const MIN_ANIMATION_MS = 2000; // keep the animation up for demo polish
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PHRASES = [
  'Finding best ReLife route…',
  'Scoring resale vs donate vs warehouse…',
  'Matching nearby demand…',
  'Calculating Green Credits…',
];

export default function FindingRouteScreen({ navigation, route }) {
  const { listing_id } = route.params || {};
  const [error, setError] = useState('');
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [retryToken, setRetryToken] = useState(0);

  const cancelledRef = useRef(false);
  const spin = useRef(new Animated.Value(0)).current;

  // Rotating status phrases.
  useEffect(() => {
    const id = setInterval(() => setPhraseIdx((i) => (i + 1) % PHRASES.length), 1400);
    return () => clearInterval(id);
  }, []);

  // Spinning ring.
  useEffect(() => {
    Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 1200,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, [spin]);

  // The poll loop. Re-runs when retryToken changes.
  useEffect(() => {
    cancelledRef.current = false;
    setError('');

    (async () => {
      const start = Date.now();
      let attempts = 0;

      while (!cancelledRef.current && attempts < MAX_ATTEMPTS) {
        attempts += 1;
        try {
          const res = await getListingStatus(listing_id);
          // 200 + processing => keep polling. Only network/5xx throw (caught below).
          if (res?.status === 'listed' && res.listing) {
            const elapsed = Date.now() - start;
            if (elapsed < MIN_ANIMATION_MS) await sleep(MIN_ANIMATION_MS - elapsed);
            if (!cancelledRef.current) {
              navigation.replace('RouteResult', { listing: res.listing });
            }
            return;
          }
        } catch (e) {
          // Network / 5xx for a single tick — swallow and keep trying until timeout.
        }
        await sleep(POLL_INTERVAL_MS);
      }

      if (!cancelledRef.current) {
        setError('Still preparing your route. This is taking longer than expected.');
      }
    })();

    return () => {
      cancelledRef.current = true;
    };
  }, [listing_id, retryToken, navigation]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.ring, { transform: [{ rotate }] }]}>
        <Text style={styles.ringEmoji}>🧭</Text>
      </Animated.View>

      {!error ? (
        <>
          <Text style={styles.phrase}>{PHRASES[phraseIdx]}</Text>
          <ActivityIndicator color={colors.accent} style={{ marginTop: spacing.lg }} />
          <Text style={styles.note}>ReLife routing runs asynchronously — hang tight.</Text>
        </>
      ) : (
        <View style={styles.errorWrap}>
          <ErrorBanner message={error} />
          <PrimaryButton
            title="Retry"
            onPress={() => setRetryToken((t) => t + 1)}
            style={{ marginTop: spacing.lg }}
          />
          <PrimaryButton
            title="Back to home"
            variant="ghost"
            onPress={() => navigation.navigate('Home')}
          />
        </View>
      )}
      <SimulatedDataTag />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  ring: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    borderColor: colors.accent,
    borderTopColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  ringEmoji: { fontSize: 40 },
  phrase: { color: '#fff', fontSize: font.h3, fontWeight: '800', textAlign: 'center' },
  note: { color: '#9fb0c2', fontSize: font.small, marginTop: spacing.lg, textAlign: 'center' },
  errorWrap: { width: '100%' },
});
