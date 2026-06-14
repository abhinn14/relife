import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

// Renders one inspection step's instruction + hint, with a "Step X/Y" progress pill.
export default function ChecklistStepCard({ step, index, total, style }) {
  if (!step) return null;
  return (
    <View style={[styles.card, style]}>
      <View style={styles.headerRow}>
        <View style={styles.progressPill}>
          <Text style={styles.progressText}>
            Step {index + 1}/{total}
          </Text>
        </View>
        <Text style={styles.title} numberOfLines={2}>
          {step.title}
        </Text>
      </View>
      <Text style={styles.instruction}>{step.instruction}</Text>
      {step.hint || step.expected_visual_evidence ? (
        <View style={styles.hintBox}>
          <Text style={styles.hintLabel}>💡 What we need to see</Text>
          <Text style={styles.hintText}>{step.hint || step.expected_visual_evidence}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  progressPill: {
    backgroundColor: colors.navy,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginRight: spacing.md,
  },
  progressText: { color: '#fff', fontWeight: '800', fontSize: font.small },
  title: { flex: 1, fontSize: font.h3, fontWeight: '800', color: colors.text },
  instruction: { fontSize: font.body, color: colors.text, lineHeight: 22 },
  hintBox: {
    marginTop: spacing.md,
    backgroundColor: '#fff7ec',
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#ffe2bd',
  },
  hintLabel: { color: colors.accentDark, fontWeight: '800', fontSize: font.small },
  hintText: { color: colors.text, fontSize: font.small, marginTop: 2, lineHeight: 19 },
});
