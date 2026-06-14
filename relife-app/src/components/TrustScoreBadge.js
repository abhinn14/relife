import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

function tone(score) {
  if (score >= 80) return colors.green;
  if (score >= 60) return colors.warning;
  return colors.danger;
}

export default function TrustScoreBadge({ score = 0, label = 'Trust', style }) {
  const c = tone(score);
  return (
    <View style={[styles.badge, { borderColor: c }, style]}>
      <Text style={[styles.shield, { color: c }]}>🛡️</Text>
      <Text style={[styles.text, { color: c }]}>
        {label} {score}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    backgroundColor: '#fff',
    alignSelf: 'flex-start',
  },
  shield: { fontSize: font.small, marginRight: spacing.xs },
  text: { fontSize: font.small, fontWeight: '800' },
});
