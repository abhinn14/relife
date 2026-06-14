import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

// Inline red banner with an optional retry action. Renders nothing if no message.
export default function ErrorBanner({ message, onRetry, style }) {
  if (!message) return null;
  return (
    <View style={[styles.banner, style]}>
      <Text style={styles.icon}>⚠️</Text>
      <Text style={styles.text}>{message}</Text>
      {onRetry ? (
        <TouchableOpacity onPress={onRetry} style={styles.retryBtn} activeOpacity={0.8}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fdecec',
    borderColor: colors.danger,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  icon: { fontSize: font.body, marginRight: spacing.sm },
  text: { flex: 1, color: '#8a2a2a', fontSize: font.small, fontWeight: '600' },
  retryBtn: {
    marginLeft: spacing.sm,
    backgroundColor: colors.danger,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.sm,
  },
  retryText: { color: '#fff', fontWeight: '700', fontSize: font.small },
});
