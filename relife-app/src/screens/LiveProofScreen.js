import React, { useEffect, useState } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';

import { generateChecklist, verifyStep, finalizeInspection } from '../api/client';
import { capturePhoto } from '../utils/media';
import { useAuth } from '../context/AuthContext';
import ChecklistStepCard from '../components/ChecklistStepCard';
import PrimaryButton from '../components/PrimaryButton';
import ErrorBanner from '../components/ErrorBanner';
import LoadingOverlay from '../components/LoadingOverlay';
import SimulatedDataTag from '../components/SimulatedDataTag';
import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

export default function LiveProofScreen({ navigation, route }) {
  const product = route.params?.product || { category: 'shoes' };
  const receiptData = route.params?.receipt_data || product;
  const { user } = useAuth();

  const [steps, setSteps] = useState([]);
  const [loadingSteps, setLoadingSteps] = useState(true);
  const [error, setError] = useState('');

  const [index, setIndex] = useState(0);
  const [images, setImages] = useState([]); // [{step_id, image_base64}]
  const [current, setCurrent] = useState(null); // {uri, base64, sample?}
  const [verifying, setVerifying] = useState(false);
  const [fail, setFail] = useState(null); // {reason, retry}
  const [passFlash, setPassFlash] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  const loadSteps = async () => {
    setLoadingSteps(true);
    setError('');
    try {
      // LLM-first: Gemini builds a product-specific checklist from the receipt context.
      const res = await generateChecklist(product.category || 'general', receiptData);
      setSteps(res.steps || []);
    } catch (e) {
      setError(e?.message || 'Could not load the checklist.');
    } finally {
      setLoadingSteps(false);
    }
  };

  useEffect(() => {
    loadSteps();
  }, []);

  const total = steps.length;
  const step = steps[index];

  const onCamera = async () => {
    const photo = await capturePhoto();
    if (photo) {
      setFail(null);
      setCurrent(photo);
    }
  };

  const handleVerify = async (forceFail = false) => {
    if (!step) return;
    setError('');
    setFail(null);
    setVerifying(true);
    const stepId = forceFail ? '__force_fail__' : step.step_id;
    try {
      const res = await verifyStep({
        step_id: stepId,
        image_base64: current?.base64 ?? null,
        // Send the generated step so Gemini judges the photo against THIS step.
        step: forceFail ? undefined : step,
      });
      if (res?.pass) {
        const nextImages = [...images, { step_id: step.step_id, image_base64: current?.base64 ?? null }];
        setImages(nextImages);
        setPassFlash(true);
        setTimeout(() => {
          setPassFlash(false);
          setCurrent(null);
          if (index + 1 >= total) {
            finalize(nextImages);
          } else {
            setIndex(index + 1);
          }
        }, 700);
      } else {
        // {pass:false} -> show reason + retry instruction, force a recapture.
        setFail({ reason: res?.reason || 'Could not verify this view.', retry: res?.retry_instruction });
        setCurrent(null);
      }
    } catch (e) {
      setError(e?.message || 'Verification failed. Try again.');
    } finally {
      setVerifying(false);
    }
  };

  const finalize = async (finalImages) => {
    setFinalizing(true);
    setError('');
    try {
      const seller = {
        seller_id: user?.user_id,
        name: user?.name,
        phone: user?.phone,
        location: user?.location,
      };
      const res = await finalizeInspection({
        product: {
          name: product.name,
          category: product.category || 'shoes',
          brand: product.brand || '',
          model: product.model || '',
          original_price: product.original_price,
          size: product.size,
          receipt_verified: product.receipt_verified,
        },
        seller,
        images: finalImages,
        checklist_steps: steps, // preserve dynamic step ids/titles into proof_assets
      });
      navigation.replace('HealthCard', {
        listing_id: res.listing_id,
        health_card: res.health_card,
        proof_assets: res.proof_assets,
        product,
      });
    } catch (e) {
      setError(e?.message || 'Could not finalize the inspection. Try again.');
      setFinalizing(false);
    }
  };

  if (loadingSteps) {
    return <LoadingOverlay visible message="Loading checklist…" />;
  }

  if (error && !steps.length) {
    return (
      <View style={[styles.flex, styles.center]}>
        <ErrorBanner message={error} onRetry={loadSteps} style={{ margin: spacing.lg }} />
      </View>
    );
  }

  const doneCount = images.length;

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* progress dots */}
        <View style={styles.dots}>
          {steps.map((s, i) => (
            <View
              key={s.step_id}
              style={[
                styles.dot,
                i < doneCount && styles.dotDone,
                i === index && styles.dotCurrent,
              ]}
            />
          ))}
        </View>

        <ChecklistStepCard step={step} index={index} total={total} />

        {/* capture preview — tapping the box opens the camera */}
        <TouchableOpacity
          style={styles.previewBox}
          activeOpacity={current?.uri ? 1 : 0.85}
          onPress={current ? undefined : onCamera}
          disabled={!!current}
        >
          {current?.uri ? (
            <Image source={{ uri: current.uri }} style={styles.previewImg} resizeMode="cover" />
          ) : (
            <View style={styles.previewPlaceholder}>
              <Text style={{ fontSize: 44 }}>📸</Text>
              <Text style={styles.previewHint}>Tap to capture this view</Text>
            </View>
          )}
        </TouchableOpacity>

        {fail ? (
          <View style={styles.failBox}>
            <Text style={styles.failTitle}>✗ {fail.reason}</Text>
            {fail.retry ? <Text style={styles.failRetry}>{fail.retry}</Text> : null}
            <Text style={styles.failTag}>Please retake this photo.</Text>
          </View>
        ) : null}

        <ErrorBanner message={error} style={{ marginTop: spacing.sm }} />

        {current ? (
          <>
            <PrimaryButton title="Verify photo" onPress={() => handleVerify(false)} style={{ marginTop: spacing.sm }} />
            <View style={styles.btnRow}>
              <PrimaryButton title="Retake" variant="secondary" onPress={() => setCurrent(null)} style={styles.halfBtn} />
              <PrimaryButton
                title="Simulate bad photo"
                variant="ghost"
                onPress={() => handleVerify(true)}
                style={styles.halfBtn}
              />
            </View>
          </>
        ) : null}
      </ScrollView>

      {/* success flash */}
      {passFlash ? (
        <View style={styles.flash} pointerEvents="none">
          <View style={styles.flashCard}>
            <Text style={styles.flashTick}>✓</Text>
            <Text style={styles.flashText}>Verified!</Text>
          </View>
        </View>
      ) : null}

      <LoadingOverlay visible={verifying} message="Verifying photo…" />
      <LoadingOverlay visible={finalizing} message="Generating your Health Card…" />
      <SimulatedDataTag />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  center: { justifyContent: 'center' },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  dots: { flexDirection: 'row', justifyContent: 'center', marginBottom: spacing.lg, gap: spacing.xs },
  dot: { width: 22, height: 6, borderRadius: 3, backgroundColor: colors.border },
  dotDone: { backgroundColor: colors.green },
  dotCurrent: { backgroundColor: colors.accent, width: 30 },
  previewBox: {
    height: 220,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  previewImg: { width: '100%', height: '100%' },
  previewPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  previewHint: { color: colors.textMuted, marginTop: spacing.sm, fontSize: font.small },
  btnRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  halfBtn: { flex: 1 },
  failBox: {
    backgroundColor: '#fdecec',
    borderColor: colors.danger,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  failTitle: { color: '#8a2a2a', fontWeight: '800', fontSize: font.body },
  failRetry: { color: '#8a2a2a', fontSize: font.small, marginTop: spacing.xs },
  failTag: { color: colors.danger, fontWeight: '700', fontSize: font.small, marginTop: spacing.xs },
  flash: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.overlay },
  flashCard: {
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.xxl,
    alignItems: 'center',
  },
  flashTick: { fontSize: 48, color: colors.green, fontWeight: '900' },
  flashText: { fontSize: font.h3, fontWeight: '800', color: colors.text, marginTop: spacing.sm },
});
