import React from 'react';
import { Text, TouchableOpacity, ActivityIndicator, StyleSheet, View } from 'react-native';

import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

// variant: 'primary' (orange) | 'secondary' (outlined) | 'ghost' (text only)
export default function PrimaryButton({
  title,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary',
  icon,
  style,
}) {
  const isDisabled = disabled || loading;
  const containerStyle = [
    styles.base,
    variant === 'primary' && styles.primary,
    variant === 'secondary' && styles.secondary,
    variant === 'ghost' && styles.ghost,
    isDisabled && styles.disabled,
    style,
  ];
  const textStyle = [
    styles.text,
    variant === 'secondary' && styles.textSecondary,
    variant === 'ghost' && styles.textGhost,
  ];

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      disabled={isDisabled}
      style={containerStyle}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.navy : colors.accent} />
      ) : (
        <View style={styles.row}>
          {icon ? <Text style={styles.icon}>{icon}  </Text> : null}
          <Text style={textStyle}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 52,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  icon: { fontSize: font.h3 },
  primary: { backgroundColor: colors.accent },
  secondary: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.accent },
  ghost: { backgroundColor: 'transparent', height: 40 },
  disabled: { opacity: 0.5 },
  text: { color: colors.navy, fontSize: font.h3, fontWeight: '700' },
  textSecondary: { color: colors.accentDark },
  textGhost: { color: colors.textMuted, fontWeight: '600' },
});
