import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

const rupee = (n) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`;

function Line({ label, value, muted }) {
  return (
    <View style={styles.line}>
      <Text style={[styles.label, muted && styles.muted]}>{label}</Text>
      <Text style={[styles.value, muted && styles.muted]}>{rupee(value)}</Text>
    </View>
  );
}

// Shows the full price breakdown. `audience` tweaks which total is emphasised:
//   'buyer'  -> buyer_total emphasised
//   'seller' -> seller_payout emphasised
export default function PriceBreakdownView({ pricing, audience = 'buyer', style }) {
  if (!pricing) return null;
  const p = pricing;
  return (
    <View style={[styles.card, style]}>
      <Line label="Base price" value={p.base_price} />
      <Line label="Delivery fee" value={p.delivery_fee} muted />
      <Line label="Amazon fee" value={p.amazon_fee} muted />
      <View style={styles.divider} />
      <View style={[styles.line, styles.totalLine, audience === 'buyer' && styles.emphasis]}>
        <Text style={styles.totalLabel}>Buyer total</Text>
        <Text style={styles.totalValue}>{rupee(p.buyer_total)}</Text>
      </View>
      <View style={[styles.line, styles.payoutLine, audience === 'seller' && styles.emphasis]}>
        <Text style={styles.payoutLabel}>Seller payout</Text>
        <Text style={styles.payoutValue}>{rupee(p.seller_payout)}</Text>
      </View>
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
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs + 2 },
  label: { color: colors.text, fontSize: font.body },
  value: { color: colors.text, fontSize: font.body, fontWeight: '600' },
  muted: { color: colors.textMuted },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm },
  totalLine: { paddingVertical: spacing.sm },
  totalLabel: { color: colors.text, fontSize: font.h3, fontWeight: '800' },
  totalValue: { color: colors.text, fontSize: font.h3, fontWeight: '800' },
  payoutLine: {
    backgroundColor: colors.greenLight,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
  },
  payoutLabel: { color: colors.green, fontSize: font.body, fontWeight: '700' },
  payoutValue: { color: colors.green, fontSize: font.body, fontWeight: '800' },
  emphasis: { borderWidth: 1, borderColor: colors.accent, borderRadius: radius.md },
});
