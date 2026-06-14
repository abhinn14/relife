import React, { useLayoutEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';

import { useAuth } from '../context/AuthContext';
import SimulatedDataTag from '../components/SimulatedDataTag';
import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

function ActionTile({ emoji, title, subtitle, onPress, accent }) {
  return (
    <TouchableOpacity
      style={[styles.tile, accent && styles.tileAccent]}
      activeOpacity={0.9}
      onPress={onPress}
    >
      <Text style={styles.tileEmoji}>{emoji}</Text>
      <Text style={styles.tileTitle}>{title}</Text>
      <Text style={styles.tileSubtitle}>{subtitle}</Text>
    </TouchableOpacity>
  );
}

export default function HomeScreen({ navigation }) {
  const { user, logout } = useAuth();

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={logout} style={{ paddingHorizontal: spacing.sm }}>
          <Text style={styles.logout}>Logout</Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation, logout]);

  const loc = user?.location;

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.greetCard}>
          <Text style={styles.hi}>Hi, {user?.name || 'there'} 👋</Text>
          <Text style={styles.phone}>{user?.phone}</Text>
          {loc ? (
            <Text style={styles.location}>
              📍 {loc.area}, {loc.city}
            </Text>
          ) : null}
        </View>

        <Text style={styles.sectionTitle}>What would you like to do?</Text>

        <View style={styles.tiles}>
          <ActionTile
            emoji="🏷️"
            title="Sell"
            subtitle="List an item with LiveProof"
            accent
            onPress={() => navigation.navigate('ReceiptUpload')}
          />
          <ActionTile
            emoji="🛍️"
            title="Buy"
            subtitle="Shop verified second-life items"
            onPress={() => navigation.navigate('BuyMarketplace')}
          />
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>🌱 Second Life Commerce</Text>
          <Text style={styles.infoText}>
            Every item you resell through ReLife is verified with LiveProof and routed for the
            highest value and lowest carbon — earning you Green Credits.
          </Text>
        </View>
      </ScrollView>
      <SimulatedDataTag />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { padding: spacing.lg },
  logout: { color: colors.accent, fontWeight: '800', fontSize: font.small },
  greetCard: {
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    padding: spacing.xl,
  },
  hi: { color: '#fff', fontSize: font.h1, fontWeight: '900' },
  phone: { color: '#c7d0db', fontSize: font.body, marginTop: spacing.xs },
  location: { color: colors.accent, fontSize: font.small, fontWeight: '700', marginTop: spacing.sm },
  sectionTitle: {
    fontSize: font.h3,
    fontWeight: '800',
    color: colors.text,
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  tiles: { flexDirection: 'row', gap: spacing.md },
  tile: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 140,
    justifyContent: 'center',
  },
  tileAccent: { borderColor: colors.accent, borderWidth: 2 },
  tileEmoji: { fontSize: 34 },
  tileTitle: { fontSize: font.h2, fontWeight: '900', color: colors.text, marginTop: spacing.sm },
  tileSubtitle: { fontSize: font.small, color: colors.textMuted, marginTop: spacing.xs },
  infoCard: {
    backgroundColor: colors.greenLight,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.xl,
    borderWidth: 1,
    borderColor: '#cfe9da',
  },
  infoTitle: { fontSize: font.body, fontWeight: '800', color: colors.green },
  infoText: { fontSize: font.small, color: colors.green, marginTop: spacing.xs, lineHeight: 20 },
});
