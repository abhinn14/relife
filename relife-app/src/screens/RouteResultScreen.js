import React from 'react';
import { View, Text, ScrollView, Alert, StyleSheet } from 'react-native';

import MatchWindowBadge from '../components/MatchWindowBadge';
import GreenCreditsBadge from '../components/GreenCreditsBadge';
import PriceBreakdownView from '../components/PriceBreakdownView';
import PrimaryButton from '../components/PrimaryButton';
import SimulatedDataTag from '../components/SimulatedDataTag';
import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

export default function RouteResultScreen({ navigation, route }) {
  const { listing } = route.params || {};
  const r = listing?.route || {};
  const pricing = listing?.pricing;
  const credits = listing?.green_credits || {};

  const goHome = () => navigation.navigate('Home');

  const donate = () => {
    Alert.alert(
      'Donate instead?',
      'Your item will be routed to a partner NGO and you still earn Green Credits. 🌱',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Confirm donation', onPress: goHome },
      ]
    );
  };

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.successRow}>
          <Text style={styles.successEmoji}>🎉</Text>
          <Text style={styles.successText}>Your item is listed!</Text>
        </View>

        {/* Route card */}
        <View style={styles.routeCard}>
          <Text style={styles.routeKicker}>Recommended route</Text>
          <Text style={styles.routeType}>{r.type}</Text>

          <View style={styles.badgeRow}>
            <MatchWindowBadge hours={r.match_window_hours} />
            {listing?.distance_km != null ? (
              <View style={styles.distancePill}>
                <Text style={styles.distanceText}>📍 {listing.distance_km} km away</Text>
              </View>
            ) : null}
          </View>

          {r.why ? <Text style={styles.why}>{r.why}</Text> : null}

          {r.fallback ? (
            <View style={styles.fallbackBox}>
              <Text style={styles.fallbackLabel}>Fallback</Text>
              <Text style={styles.fallbackText}>{r.fallback}</Text>
            </View>
          ) : null}
        </View>

        {listing?.health_card?.inspection_proof ? (
          <View style={styles.trustRow}>
            <Text style={styles.proofText}>✓ {listing.health_card.inspection_proof}</Text>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Pricing</Text>
        <PriceBreakdownView pricing={pricing} audience="seller" />

        <GreenCreditsBadge seller={credits.seller} buyer={credits.buyer} style={{ marginTop: spacing.lg }} />

        <PrimaryButton title="Done" onPress={goHome} style={{ marginTop: spacing.xl }} />
        {r.donate_available ? (
          <PrimaryButton title="Donate instead 🌱" variant="secondary" onPress={donate} style={{ marginTop: spacing.md }} />
        ) : null}
      </ScrollView>
      <SimulatedDataTag />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  successRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg },
  successEmoji: { fontSize: 28, marginRight: spacing.sm },
  successText: { fontSize: font.h2, fontWeight: '900', color: colors.text },
  routeCard: {
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  routeKicker: {
    color: colors.accent,
    fontSize: font.tiny,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  routeType: { color: '#fff', fontSize: font.h2, fontWeight: '900', marginTop: spacing.xs },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  distancePill: {
    backgroundColor: colors.navyLight,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
  },
  distanceText: { color: '#fff', fontSize: font.small, fontWeight: '700' },
  why: { color: '#c7d0db', fontSize: font.small, lineHeight: 20, marginTop: spacing.md },
  fallbackBox: {
    marginTop: spacing.md,
    backgroundColor: colors.navyLight,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  fallbackLabel: { color: colors.accent, fontSize: font.tiny, fontWeight: '800', textTransform: 'uppercase' },
  fallbackText: { color: '#fff', fontSize: font.small, marginTop: 2, lineHeight: 19 },
  trustRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.lg },
  proofText: { color: colors.green, fontWeight: '800', fontSize: font.small },
  sectionTitle: { fontSize: font.h3, fontWeight: '800', color: colors.text, marginTop: spacing.xl, marginBottom: spacing.md },
});
