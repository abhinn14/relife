import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

export default function MatchWindowBadge({ hours = 48, style }) {
  return (
    <View style={[styles.badge, style]}>
      <Text style={styles.icon}>⏱️</Text>
      <Text style={styles.text}>{hours}h match window</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.navyLight,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    alignSelf: 'flex-start',
  },
  icon: { fontSize: font.small, marginRight: spacing.xs },
  text: { color: '#fff', fontSize: font.small, fontWeight: '700' },
});
