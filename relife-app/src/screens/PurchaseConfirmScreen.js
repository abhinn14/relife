import React, { useEffect, useRef } from 'react';
import { View, Text, ScrollView, Animated, StyleSheet } from 'react-native';

import PrimaryButton from '../components/PrimaryButton';
import SimulatedDataTag from '../components/SimulatedDataTag';
import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

const rupee = (n) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`;

function TimelineNode({ icon, title, place, eta, last }) {
  return (
    <View style={styles.node}>
      <View style={styles.nodeLeft}>
        <View style={styles.nodeDot}>
          <Text style={styles.nodeIcon}>{icon}</Text>
        </View>
        {!last ? <View style={styles.nodeLine} /> : null}
      </View>
      <View style={styles.nodeBody}>
        <Text style={styles.nodeTitle}>{title}</Text>
        <Text style={styles.nodePlace}>{place}</Text>
        <Text style={styles.nodeEta}>{eta}</Text>
      </View>
    </View>
  );
}

export default function PurchaseConfirmScreen({ navigation, route }) {
  const { order, listing } = route.params || {};
  const sellerCredits = listing?.green_credits?.seller;
  const buyerCredits = order?.buyer_credits ?? listing?.green_credits?.buyer;

  // "+credits 🌱" pop-in animation.
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.delay(350),
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }),
    ]).start();
  }, [pop]);

  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.hero}>
          <Text style={styles.heroTick}>✓</Text>
          <Text style={styles.heroTitle}>Order confirmed</Text>
          <Text style={styles.heroOrder}>#{order?.order_id}</Text>
        </View>

        {listing?.product?.name ? (
          <Text style={styles.product}>{listing.product.name}</Text>
        ) : null}

        {/* credits pop-in */}
        <Animated.View style={[styles.creditsCard, { transform: [{ scale }], opacity: pop }]}>
          <Text style={styles.creditsLeaf}>🌱</Text>
          <Text style={styles.creditsText}>+{buyerCredits} Green Credits earned</Text>
        </Animated.View>

        {/* delivery timeline */}
        <View style={styles.timelineCard}>
          <TimelineNode
            icon="📦"
            title="Pickup from seller"
            place={order?.pickup?.from || 'Seller'}
            eta={order?.pickup?.eta || '—'}
          />
          <TimelineNode
            icon="🏠"
            title="Delivery to you"
            place={order?.delivery?.to || 'You'}
            eta={order?.delivery?.eta || '—'}
            last
          />
        </View>

        {/* settlement */}
        <View style={styles.settleCard}>
          <View style={styles.settleRow}>
            <Text style={styles.settleLabel}>Seller payout</Text>
            <Text style={styles.settleValue}>{rupee(order?.seller_payout)}</Text>
          </View>
          <View style={styles.settleRow}>
            <Text style={styles.settleLabel}>Buyer credits</Text>
            <Text style={styles.settleGreen}>🌱 +{buyerCredits}</Text>
          </View>
          {sellerCredits != null ? (
            <View style={styles.settleRow}>
              <Text style={styles.settleLabel}>Seller credits</Text>
              <Text style={styles.settleGreen}>🌱 +{sellerCredits}</Text>
            </View>
          ) : null}
        </View>

        <PrimaryButton
          title="Continue shopping"
          onPress={() => navigation.navigate('BuyMarketplace')}
          style={{ marginTop: spacing.xl }}
        />
        <PrimaryButton title="Back to home" variant="ghost" onPress={() => navigation.navigate('Home')} />
      </ScrollView>
      <SimulatedDataTag />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  hero: { alignItems: 'center', paddingVertical: spacing.xl },
  heroTick: {
    fontSize: 30,
    color: '#fff',
    fontWeight: '900',
    backgroundColor: colors.green,
    width: 64,
    height: 64,
    borderRadius: 32,
    textAlign: 'center',
    textAlignVertical: 'center',
    lineHeight: 64,
    overflow: 'hidden',
  },
  heroTitle: { fontSize: font.h1, fontWeight: '900', color: colors.text, marginTop: spacing.md },
  heroOrder: { fontSize: font.body, color: colors.textMuted, marginTop: spacing.xs },
  product: { fontSize: font.h3, fontWeight: '800', color: colors.text, textAlign: 'center' },
  creditsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.greenLight,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: '#cfe9da',
  },
  creditsLeaf: { fontSize: 26, marginRight: spacing.sm },
  creditsText: { fontSize: font.h3, fontWeight: '900', color: colors.green },
  timelineCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.lg,
  },
  node: { flexDirection: 'row' },
  nodeLeft: { alignItems: 'center', width: 44 },
  nodeDot: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  nodeIcon: { fontSize: 18 },
  nodeLine: { width: 2, flex: 1, backgroundColor: colors.border, marginVertical: 2 },
  nodeBody: { flex: 1, paddingBottom: spacing.lg, paddingLeft: spacing.md },
  nodeTitle: { fontSize: font.body, fontWeight: '800', color: colors.text },
  nodePlace: { fontSize: font.small, color: colors.textMuted, marginTop: 2 },
  nodeEta: { fontSize: font.small, color: colors.accentDark, fontWeight: '700', marginTop: 2 },
  settleCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.lg,
  },
  settleRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs + 2 },
  settleLabel: { fontSize: font.body, color: colors.textMuted },
  settleValue: { fontSize: font.body, fontWeight: '800', color: colors.text },
  settleGreen: { fontSize: font.body, fontWeight: '800', color: colors.green },
});
