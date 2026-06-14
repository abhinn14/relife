import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

// Flexible: pass {seller, buyer} to show both, or {value, label} for a single chip.
export default function GreenCreditsBadge({ seller, buyer, value, label, style }) {
  if (value != null) {
    return (
      <View style={[styles.chip, style]}>
        <Text style={styles.leaf}>🌱</Text>
        <Text style={styles.chipText}>
          {label ? `${label} ` : ''}+{value} credits
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.box, style]}>
      <Text style={styles.leaf}>🌱</Text>
      <View style={styles.col}>
        <Text style={styles.title}>Green Credits</Text>
        <Text style={styles.detail}>
          Seller +{seller ?? 0} · Buyer +{buyer ?? 0}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.greenLight,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#cfe9da',
  },
  col: { marginLeft: spacing.sm },
  title: { color: colors.green, fontWeight: '800', fontSize: font.body },
  detail: { color: colors.green, fontSize: font.small, marginTop: 2 },
  leaf: { fontSize: font.h3 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.greenLight,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#cfe9da',
  },
  chipText: { color: colors.green, fontWeight: '700', fontSize: font.small, marginLeft: spacing.xs },
});
