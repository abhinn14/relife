import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';

import { sendOtp } from '../api/client';
import { USE_MOCKS } from '../config';
import PrimaryButton from '../components/PrimaryButton';
import ErrorBanner from '../components/ErrorBanner';
import SimulatedDataTag from '../components/SimulatedDataTag';
import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

// Basic E.164-ish check: a + and 8–15 digits.
const isValidPhone = (p) => /^\+\d{8,15}$/.test(p.replace(/\s/g, ''));

export default function PhoneLoginScreen({ navigation }) {
  // Start empty so the user enters their own number (placeholder shows the format).
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const onContinue = async () => {
    const clean = phone.replace(/\s/g, '');
    if (!isValidPhone(clean)) {
      setError('Enter a valid phone with country code, e.g. +919876543210');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await sendOtp(clean);
      navigation.navigate('Otp', { phone: clean, devOtp: res?.dev_otp || null });
    } catch (e) {
      setError(e?.message || 'Could not send OTP. Check the Auth service is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <Text style={styles.logo}>ReLife</Text>
          <Text style={styles.tagline}>Give products a second life ♻️</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>Mobile number</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="+91 98765 43210"
            placeholderTextColor={colors.textMuted}
            autoFocus
          />
          <Text style={styles.help}>
            We'll send a one-time code to verify your number.
          </Text>

          <ErrorBanner message={error} style={{ marginTop: spacing.md }} />

          <PrimaryButton
            title="Send OTP"
            onPress={onContinue}
            loading={loading}
            style={{ marginTop: spacing.lg }}
          />

          {USE_MOCKS ? (
            <Text style={styles.demoHint}>Demo mode — OTP is 123456</Text>
          ) : null}
        </View>
      </ScrollView>
      <SimulatedDataTag />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl },
  hero: { alignItems: 'center', marginBottom: spacing.xxl },
  logo: { fontSize: 48, fontWeight: '900', color: colors.navy, letterSpacing: 1 },
  tagline: { fontSize: font.body, color: colors.textMuted, marginTop: spacing.xs },
  form: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: { fontSize: font.small, fontWeight: '700', color: colors.textMuted, marginBottom: spacing.sm },
  input: {
    height: 54,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    fontSize: font.h3,
    color: colors.text,
    backgroundColor: '#fff',
  },
  help: { fontSize: font.small, color: colors.textMuted, marginTop: spacing.sm },
  demoHint: {
    textAlign: 'center',
    color: colors.accentDark,
    fontWeight: '700',
    marginTop: spacing.lg,
    fontSize: font.small,
  },
});
