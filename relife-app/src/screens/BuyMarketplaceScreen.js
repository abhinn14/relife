import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { getMarketplace } from '../api/client';
import { useAuth } from '../context/AuthContext';
import ProofImage from '../components/ProofImage';
import ErrorBanner from '../components/ErrorBanner';
import SimulatedDataTag from '../components/SimulatedDataTag';
import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

const rupee = (n) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`;

function ListingCard({ item, onPress }) {
  const price = item.pricing?.buyer_total ?? item.pricing?.base_price;
  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.9} onPress={onPress}>
      <View style={styles.thumb}>
        <ProofImage url={item.thumbnail_url || item.proof_assets?.[0]?.image_url} title={item.product?.name} />
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.name} numberOfLines={1}>{item.product?.name}</Text>
        <Text style={styles.meta}>
          Size {item.product?.size || '—'} · 📍 {item.distance_km} km
        </Text>
        <View style={styles.cardFooter}>
          <Text style={styles.price}>{rupee(price)}</Text>
        </View>
        {item.green_credits?.buyer != null ? (
          <Text style={styles.credits}>🌱 +{item.green_credits.buyer} buyer credits</Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

export default function BuyMarketplaceScreen({ navigation }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const loc = user?.location || {};
      const res = await getMarketplace(loc.lat, loc.lng);
      // Tolerate either {listings:[...]} or a bare array from the marketplace service.
      const list = Array.isArray(res) ? res : res?.listings || [];
      setItems(list);
    } catch (e) {
      setError(e?.message || 'Could not load the marketplace. Check the service is running.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Reload each time the screen gains focus (e.g. after a purchase).
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading) {
    return (
      <View style={[styles.flex, styles.center]}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>Finding items near you…</Text>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      {error ? (
        <ErrorBanner message={error} onRetry={load} style={{ margin: spacing.lg }} />
      ) : null}

      <FlatList
        data={items}
        keyExtractor={(it) => it.listing_id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <ListingCard
            item={item}
            onPress={() => navigation.navigate('ProductDetail', { listing_id: item.listing_id })}
          />
        )}
        ListEmptyComponent={
          !error ? (
            <View style={styles.empty}>
              <Text style={{ fontSize: 44 }}>🛍️</Text>
              <Text style={styles.emptyTitle}>No items nearby yet</Text>
              <Text style={styles.emptyText}>Check back soon — new second-life items arrive daily.</Text>
            </View>
          ) : null
        }
      />
      <SimulatedDataTag />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  center: { justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: colors.textMuted, marginTop: spacing.md },
  list: { padding: spacing.lg },
  header: { fontSize: font.body, fontWeight: '700', color: colors.textMuted, marginBottom: spacing.md },
  card: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  thumb: { width: 110, height: 110 },
  cardBody: { flex: 1, padding: spacing.md },
  name: { fontSize: font.h3, fontWeight: '800', color: colors.text },
  meta: { fontSize: font.small, color: colors.textMuted, marginTop: 2 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
  price: { fontSize: font.h3, fontWeight: '900', color: colors.text },
  credits: { fontSize: font.tiny, color: colors.green, fontWeight: '700', marginTop: spacing.xs },
  empty: { alignItems: 'center', paddingVertical: spacing.xxl },
  emptyTitle: { fontSize: font.h3, fontWeight: '800', color: colors.text, marginTop: spacing.md },
  emptyText: { fontSize: font.small, color: colors.textMuted, marginTop: spacing.xs, textAlign: 'center' },
});
