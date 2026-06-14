import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';

import { analyzeReceipt } from '../api/client';
import { capturePhoto, pickPhoto } from '../utils/media';
import PrimaryButton from '../components/PrimaryButton';
import ErrorBanner from '../components/ErrorBanner';
import LoadingOverlay from '../components/LoadingOverlay';
import SimulatedDataTag from '../components/SimulatedDataTag';
import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

// Read-only row: extracted by Gemini and shown as-is (not editable). Hidden entirely
// when there is no value, so empty fields don't clutter the card.
function DetailRow({ label, value }) {
  if (value == null || String(value).trim() === '') return null;
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{String(value)}</Text>
    </View>
  );
}

export default function ReceiptUploadScreen({ navigation, route }) {
  // No category is picked up front anymore — Gemini extracts it from the receipt.
  const fallbackCategory = route.params?.category || 'general';

  const [receiptUri, setReceiptUri] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null); // { name, original_price, size, order_date, receipt_verified }

  const runAnalyze = async (image_base64, uri) => {
    setError('');
    setReceiptUri(uri || null);
    setAnalyzing(true);
    try {
      const res = await analyzeReceipt({ image_base64: image_base64 || null });
      setForm({
        name: res.name || '',
        brand: res.brand || '',
        model: res.model || '',
        category: res.category || fallbackCategory,
        original_price: res.original_price ?? 0,
        size: res.size || '',
        order_date: res.order_date || '',
        receipt_verified: res.receipt_verified ?? true,
      });
    } catch (e) {
      setError(e?.message || 'Could not analyze receipt. Check the Inspection service.');
    } finally {
      setAnalyzing(false);
    }
  };

  const onCamera = async () => {
    const photo = await capturePhoto();
    if (photo) runAnalyze(photo.base64, photo.uri);
  };
  const onGallery = async () => {
    const photo = await pickPhoto();
    if (photo) runAnalyze(photo.base64, photo.uri);
  };

  const onContinue = () => {
    if (!form?.name) {
      setError('Add the product name to continue.');
      return;
    }
    const product = {
      name: form.name,
      category: form.category || fallbackCategory,
      brand: form.brand || '',
      model: form.model || '',
      original_price: parseInt(String(form.original_price).replace(/[^0-9]/g, ''), 10) || 0,
      size: form.size,
      receipt_verified: !!form.receipt_verified,
    };
    // receipt_data gives the dynamic-checklist generator real product context.
    const receipt_data = { ...product, order_date: form.order_date || '' };
    navigation.navigate('LiveProof', { product, receipt_data });
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Upload your receipt</Text>
        <Text style={styles.subtitle}>
          We read the product details from your receipt automatically.
        </Text>

        <View style={styles.receiptBox}>
          {receiptUri ? (
            <Image source={{ uri: receiptUri }} style={styles.receiptImg} resizeMode="cover" />
          ) : (
            <View style={styles.receiptPlaceholder}>
              <Text style={{ fontSize: 40 }}>🧾</Text>
              <Text style={styles.placeholderText}>No receipt added yet</Text>
            </View>
          )}
        </View>

        <View style={styles.btnRow}>
          <PrimaryButton title="Camera" icon="📷" variant="secondary" onPress={onCamera} style={styles.halfBtn} />
          <PrimaryButton title="Gallery" icon="🖼️" variant="secondary" onPress={onGallery} style={styles.halfBtn} />
        </View>
        <PrimaryButton
          title="Use sample receipt (demo)"
          variant="ghost"
          onPress={() => runAnalyze(null, null)}
        />

        <ErrorBanner message={error} style={{ marginTop: spacing.sm }} />

        {form ? (
          <View style={styles.formCard}>
            <View style={styles.extractedRow}>
              <Text style={styles.extractedLabel}>Extracted details</Text>
              {form.receipt_verified ? (
                <View style={styles.verifiedPill}>
                  <Text style={styles.verifiedText}>✓ Receipt verified</Text>
                </View>
              ) : null}
            </View>
            <DetailRow label="Product name" value={form.name} />
            <DetailRow label="Brand" value={form.brand} />
            <DetailRow label="Original price" value={form.original_price ? `₹${form.original_price}` : ''} />
            <DetailRow label="Size" value={form.size} />
            <DetailRow label="Order date" value={form.order_date} />
          </View>
        ) : null}

        <PrimaryButton
          title="Continue to LiveProof"
          onPress={onContinue}
          disabled={!form?.name}
          style={{ marginTop: spacing.lg }}
        />
      </ScrollView>

      <LoadingOverlay visible={analyzing} message="Reading your receipt…" />
      <SimulatedDataTag />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  title: { fontSize: font.h1, fontWeight: '900', color: colors.text },
  subtitle: { fontSize: font.body, color: colors.textMuted, marginTop: spacing.xs, marginBottom: spacing.lg },
  receiptBox: {
    height: 180,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    marginBottom: spacing.md,
  },
  receiptImg: { width: '100%', height: '100%' },
  receiptPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  placeholderText: { color: colors.textMuted, marginTop: spacing.sm, fontSize: font.small },
  btnRow: { flexDirection: 'row', gap: spacing.md },
  halfBtn: { flex: 1 },
  formCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.md,
  },
  extractedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  extractedLabel: {
    fontSize: font.small,
    fontWeight: '800',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  verifiedPill: {
    backgroundColor: colors.greenLight,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: '#cfe9da',
  },
  verifiedText: { color: colors.green, fontWeight: '800', fontSize: font.tiny },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  detailLabel: { fontSize: font.small, color: colors.textMuted, fontWeight: '600' },
  detailValue: {
    fontSize: font.body,
    color: colors.text,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'right',
    marginLeft: spacing.md,
  },
});
