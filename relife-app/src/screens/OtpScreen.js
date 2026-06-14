import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
} from 'react-native';

import { verifyOtp, sendOtp } from '../api/client';
import { USE_MOCKS } from '../config';
import { useAuth } from '../context/AuthContext';
import OtpInput from '../components/OtpInput';
import PrimaryButton from '../components/PrimaryButton';
import ErrorBanner from '../components/ErrorBanner';
import SimulatedDataTag from '../components/SimulatedDataTag';
import colors from '../theme/colors';
import { spacing, font } from '../theme/spacing';

export default function OtpScreen({ navigation, route }) {
  const { phone, devOtp } = route.params || {};
  const { login } = useAuth();

  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // In mock mode the send-otp response carries dev_otp — auto-fill it for demo speed.
  useEffect(() => {
    if (devOtp) setCode(String(devOtp));
  }, [devOtp]);

  const submit = async (value) => {
    const otp = (value ?? code).trim();
    if (otp.length !== 6) {
      setError('Enter the 6-digit code.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await verifyOtp(phone, otp);
      if (res.is_new_user) {
        // First-time user: collect their name before entering the app.
        setLoading(false);
        navigation.navigate('NameSetup', { token: res.token, user: res.user });
        return;
      }
      // Returning user: store token + user; the navigator switches to Home automatically.
      await login(res.token, res.user);
    } catch (e) {
      setError(e?.status === 400 ? 'Invalid or expired OTP' : e?.message || 'Verification failed');
      setLoading(false);
    }
  };

  const resend = async () => {
    setError('');
    try {
      const res = await sendOtp(phone);
      if (res?.dev_otp) setCode(String(res.dev_otp));
    } catch (e) {
      setError(e?.message || 'Could not resend OTP');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Enter the code</Text>
        <Text style={styles.subtitle}>
          Sent to <Text style={styles.phone}>{phone}</Text>
        </Text>

        <OtpInput value={code} onChange={setCode} onComplete={submit} />

        {USE_MOCKS ? (
          <Text style={styles.demoHint}>Demo OTP: 123456</Text>
        ) : devOtp ? (
          <Text style={styles.demoHint}>Dev OTP: {devOtp}</Text>
        ) : (
          <Text style={styles.demoHint}>Code sent via SMS</Text>
        )}

        <ErrorBanner message={error} style={{ marginTop: spacing.md }} />

        <PrimaryButton
          title="Verify & continue"
          onPress={() => submit()}
          loading={loading}
          style={{ marginTop: spacing.xl }}
        />

        <TouchableOpacity onPress={resend} style={styles.resend} disabled={loading}>
          <Text style={styles.resendText}>Resend code</Text>
        </TouchableOpacity>
      </ScrollView>
      <SimulatedDataTag />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl },
  title: { fontSize: font.h1, fontWeight: '900', color: colors.text },
  subtitle: { fontSize: font.body, color: colors.textMuted, marginTop: spacing.xs, marginBottom: spacing.xl },
  phone: { color: colors.text, fontWeight: '700' },
  demoHint: { textAlign: 'center', color: colors.accentDark, fontWeight: '700', marginTop: spacing.lg, fontSize: font.small },
  resend: { alignItems: 'center', marginTop: spacing.lg },
  resendText: { color: colors.textMuted, fontWeight: '700', fontSize: font.small },
});
