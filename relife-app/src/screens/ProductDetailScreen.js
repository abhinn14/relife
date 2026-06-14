import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';

import { getListing, buyListing } from '../api/client';
import { useAuth } from '../context/AuthContext';
import HealthCardView from '../components/HealthCardView';
import ProofGallery from '../components/ProofGallery';
import PriceBreakdownView from '../components/PriceBreakdownView';
import GreenCreditsBadge from '../components/GreenCreditsBadge';
import MatchWindowBadge from '../components/MatchWindowBadge';
import PrimaryButton from '../components/PrimaryButton';
import ErrorBanner from '../components/ErrorBanner';
import LoadingOverlay from '../components/LoadingOverlay';
import SimulatedDataTag from '../components/SimulatedDataTag';
import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

const rupee = (n) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`;

export default function ProductDetailScreen({ navigation, route }) {
  const { listing_id } = route.params || {};
  const { user } = useAuth();

  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [buying, setBuying] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getListing(listing_id);
      setListing(res);
    } catch (e) {
      setError(e?.message || 'Could not load this item.');
    } finally {
      setLoading(false);
    }
  }, [listing_id]);

  useEffect(() => {
    load();
  }, [load]);

  const onBuy = async () => {
    setBuying(true);
    setError('');
    try {
      const order = await buyListing({ listing_id, buyer_id: user?.user_id });
      navigation.replace('PurchaseConfirm', { order, listing });
    } catch (e) {
      setError(e?.message || 'Purchase failed. Try again.');
      setBuying(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.flex, styles.center]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (!listing) {
    return (
      <View style={[styles.flex, styles.center]}>
        <ErrorBanner message={error || 'Item not found.'} onRetry={load} style={{ margin: spacing.lg }} />
      </View>
    );
  }

  const p = listing.product || {};
  const r = listing.route || {};
  const sellerLoc = listing.seller?.location || {};
  const sellerArea = sellerLoc.area || sellerLoc.city;
  // Match window lives at listing level (route carries type/why); fall back to route.
  const matchHours = listing.match_window?.window_hours ?? r.match_window_hours;

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.name}>{p.name}</Text>
        {r.type ? <Text style={styles.routeTag}>{r.type}</Text> : null}
        <View style={styles.metaRow}>
          {p.brand ? <Text style={styles.meta}>{p.brand}</Text> : null}
          <Text style={styles.meta}>Size {p.size || '—'}</Text>
          {p.original_price ? (
            <Text style={styles.original}>MRP {rupee(p.original_price)}</Text>
          ) : null}
        </View>
        <View style={styles.metaRow}>
          {sellerArea ? (
            <Text style={styles.meta}>👤 Seller in {sellerArea}</Text>
          ) : null}
          {listing.distance_km != null ? (
            <Text style={styles.meta}>📍 {listing.distance_km} km away</Text>
          ) : null}
        </View>

        {matchHours ? (
          <MatchWindowBadge hours={matchHours} style={{ marginTop: spacing.md }} />
        ) : null}

        <HealthCardView healthCard={listing.health_card} style={{ marginTop: spacing.lg }} />

        <Text style={styles.sectionTitle}>Proof gallery</Text>
        <ProofGallery assets={listing.proof_assets || []} />

        <Text style={styles.sectionTitle}>Price</Text>
        <PriceBreakdownView pricing={listing.pricing} audience="buyer" />

        <GreenCreditsBadge
          seller={listing.green_credits?.seller}
          buyer={listing.green_credits?.buyer}
          style={{ marginTop: spacing.lg }}
        />

        <ErrorBanner message={error} style={{ marginTop: spacing.md }} />

        <PrimaryButton
          title={`Buy now · ${rupee(listing.pricing?.buyer_total)}`}
          icon="🛒"
          onPress={onBuy}
          style={{ marginTop: spacing.lg }}
        />
      </ScrollView>

      <LoadingOverlay visible={buying} message="Placing your order…" />
      <SimulatedDataTag />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  center: { justifyContent: 'center', alignItems: 'center' },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  name: { fontSize: font.h1, fontWeight: '900', color: colors.text },
  routeTag: {
    fontSize: font.small,
    fontWeight: '800',
    color: colors.accentDark,
    marginTop: spacing.xs,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs, flexWrap: 'wrap' },
  meta: { fontSize: font.body, color: colors.textMuted },
  original: { fontSize: font.body, color: colors.textMuted, textDecorationLine: 'line-through' },
  sectionTitle: { fontSize: font.h3, fontWeight: '800', color: colors.text, marginTop: spacing.xl, marginBottom: spacing.md },
});
