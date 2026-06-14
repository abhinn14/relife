import React from 'react';
import { Modal, View, Text, ActivityIndicator, StyleSheet } from 'react-native';

import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

export default function LoadingOverlay({ visible, message = 'Loading…' }) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.box}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.text}>{message}</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  box: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.xxl,
    alignItems: 'center',
    minWidth: 180,
  },
  text: { marginTop: spacing.md, color: colors.text, fontSize: font.body, fontWeight: '600' },
});
