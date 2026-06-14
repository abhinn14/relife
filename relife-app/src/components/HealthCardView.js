import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

function gradeColor(grade) {
  switch (grade) {
    case 'A':
      return colors.green;
    case 'B':
      return '#3a9d6b';
    case 'C':
      return colors.warning;
    default:
      return colors.danger;
  }
}

function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export default function HealthCardView({ healthCard, style }) {
  if (!healthCard) return null;
  const hc = healthCard;
  const gc = gradeColor(hc.grade);

  return (
    <View style={[styles.card, style]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>ReLife Health Card</Text>
          <Text style={styles.condition}>{hc.condition}</Text>
        </View>
        <View style={[styles.gradeCircle, { borderColor: gc }]}>
          <Text style={[styles.gradeText, { color: gc }]}>{hc.grade}</Text>
        </View>
      </View>

      <View style={styles.badgeRow}>
        <View style={styles.proofPill}>
          <Text style={styles.proofText}>✓ {hc.inspection_proof}</Text>
        </View>
      </View>

      <View style={styles.divider} />

      <Row label="Quality score" value={`${hc.quality_score}/100`} />
      {hc.sole_wear ? <Row label="Wear level" value={hc.sole_wear} /> : null}
      <Row label="Damage" value={hc.damage} />
      <Row label="Resale readiness" value={cap(hc.resale_readiness)} />
      <Row label="Usable / Repairable" value={`${yn(hc.usable)} / ${yn(hc.repairable)}`} />

      {hc.buyer_summary ? <Text style={styles.summary}>{hc.buyer_summary}</Text> : null}
    </View>
  );
}

const cap = (s) => (s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : '—');
const yn = (b) => (b ? 'Yes' : 'No');

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kicker: {
    fontSize: font.tiny,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    fontWeight: '700',
  },
  condition: { fontSize: font.h2, fontWeight: '800', color: colors.text, marginTop: 2 },
  gradeCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradeText: { fontSize: font.h2, fontWeight: '900' },
  badgeRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, gap: spacing.sm },
  proofPill: {
    backgroundColor: colors.greenLight,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    borderWidth: 1,
    borderColor: '#cfe9da',
  },
  proofText: { color: colors.green, fontWeight: '800', fontSize: font.small },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs + 2 },
  rowLabel: { color: colors.textMuted, fontSize: font.body },
  rowValue: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  summary: {
    marginTop: spacing.md,
    color: colors.text,
    fontSize: font.small,
    fontStyle: 'italic',
    lineHeight: 20,
    backgroundColor: colors.bg,
    padding: spacing.md,
    borderRadius: radius.md,
  },
});
