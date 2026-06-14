import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';

import SimulatedDataTag from '../components/SimulatedDataTag';
import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

// The inspection checklist is generated dynamically by Gemini from the receipt, so
// any category works. Shoes is the headline demo path.
const CATEGORIES = [
  { key: 'shoes', label: 'Shoes', emoji: '👟', active: true },
  { key: 'clothing', label: 'Clothing', emoji: '👕', active: true },
  { key: 'electronics', label: 'Electronics', emoji: '📱', active: true },
  { key: 'bags', label: 'Bags', emoji: '🎒', active: true },
];

export default function SellCategoryScreen({ navigation }) {
  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>What are you selling?</Text>
        <Text style={styles.subtitle}>Pick a category to start the LiveProof inspection.</Text>

        <View style={styles.grid}>
          {CATEGORIES.map((c) => (
            <View key={c.key} style={styles.cell}>
              <TouchableOpacity
                activeOpacity={c.active ? 0.85 : 1}
                disabled={!c.active}
                style={[styles.tile, c.active ? styles.tileActive : styles.tileDisabled]}
                onPress={() => navigation.navigate('ReceiptUpload', { category: c.key })}
              >
                <Text style={styles.emoji}>{c.emoji}</Text>
                <Text style={[styles.label, !c.active && styles.labelDisabled]}>{c.label}</Text>
                {!c.active ? <Text style={styles.soon}>Coming soon</Text> : null}
              </TouchableOpacity>
            </View>
          ))}
        </View>
      </ScrollView>
      <SimulatedDataTag />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { padding: spacing.lg },
  title: { fontSize: font.h1, fontWeight: '900', color: colors.text },
  subtitle: { fontSize: font.body, color: colors.textMuted, marginTop: spacing.xs, marginBottom: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.sm },
  cell: { width: '50%', padding: spacing.sm },
  tile: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    minHeight: 130,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  tileActive: { borderColor: colors.accent, borderWidth: 2 },
  tileDisabled: { opacity: 0.6 },
  emoji: { fontSize: 40 },
  label: { fontSize: font.h3, fontWeight: '800', color: colors.text, marginTop: spacing.sm },
  labelDisabled: { color: colors.textMuted },
  soon: { fontSize: font.tiny, color: colors.textMuted, marginTop: 2 },
});
