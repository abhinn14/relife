import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';

import HealthCardView from '../components/HealthCardView';
import ProofGallery from '../components/ProofGallery';
import PrimaryButton from '../components/PrimaryButton';
import SimulatedDataTag from '../components/SimulatedDataTag';
import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

export default function HealthCardScreen({ navigation, route }) {
  const { listing_id, health_card, proof_assets = [], product } = route.params || {};
  const verifiedCount = proof_assets.filter((a) => a.verified).length;

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.banner}>
          <Text style={styles.bannerTick}>✓</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>
              {verifiedCount}/{proof_assets.length || 7} LiveProof images verified
            </Text>
            <Text style={styles.bannerSub}>Your item passed ReLife inspection.</Text>
          </View>
        </View>

        {product?.name ? <Text style={styles.product}>{product.name}</Text> : null}

        <HealthCardView healthCard={health_card} style={{ marginTop: spacing.md }} />

        <Text style={styles.sectionTitle}>Proof gallery</Text>
        <ProofGallery assets={proof_assets} />

        <PrimaryButton
          title="Find my best route"
          icon="🧭"
          onPress={() => navigation.navigate('FindingRoute', { listing_id })}
          style={{ marginTop: spacing.lg }}
        />
        <PrimaryButton
          title="Back to home"
          variant="ghost"
          onPress={() => navigation.navigate('Home')}
        />
      </ScrollView>
      <SimulatedDataTag />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.green,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  bannerTick: { color: '#fff', fontSize: 32, fontWeight: '900', marginRight: spacing.md },
  bannerTitle: { color: '#fff', fontSize: font.h3, fontWeight: '900' },
  bannerSub: { color: '#dff3e7', fontSize: font.small, marginTop: 2 },
  product: { fontSize: font.h2, fontWeight: '800', color: colors.text, marginTop: spacing.lg },
  sectionTitle: {
    fontSize: font.h3,
    fontWeight: '800',
    color: colors.text,
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
});
