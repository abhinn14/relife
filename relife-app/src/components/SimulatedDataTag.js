import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

import { USE_MOCKS } from '../config';
import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

// Small corner tag shown only in mock mode, so demo viewers know data is simulated.
export default function SimulatedDataTag({ style }) {
  if (!USE_MOCKS) return null;
  return (
    <View style={[styles.tag, style]} pointerEvents="none">
      <Text style={styles.dot}>●</Text>
      <Text style={styles.text}>Simulated data</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    position: 'absolute',
    bottom: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(35,47,62,0.82)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    borderRadius: radius.pill,
    zIndex: 50,
  },
  dot: { color: colors.accent, fontSize: 8, marginRight: spacing.xs },
  text: { color: '#fff', fontSize: font.tiny, fontWeight: '600' },
});
