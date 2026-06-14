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

import { setAuthToken, updateProfile } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PrimaryButton from '../components/PrimaryButton';
import ErrorBanner from '../components/ErrorBanner';
import SimulatedDataTag from '../components/SimulatedDataTag';
import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

const DEFAULT_NAME = 'Client 1';

// Shown only for first-time users (verify-otp returned is_new_user=true). We hold the
// token here WITHOUT logging in yet, set the name, then login() so the navigator
// switches to Home with the chosen name already saved.
export default function NameSetupScreen({ route }) {
  const { token, user } = route.params || {};
  const { login } = useAuth();

  const [name, setName] = useState(
    user?.name && user.name !== DEFAULT_NAME ? user.name : ''
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const onContinue = async () => {
    const clean = name.trim();
    if (clean.length < 2) {
      setError('Please enter your name.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      // Authorize the profile call with the freshly issued token (without flipping
      // the navigator to Home yet).
      setAuthToken(token);
      const updated = await updateProfile(clean);
      await login(token, updated); // now switch to Home with the saved name
    } catch (e) {
      setAuthToken(null);
      setError(e?.message || 'Could not save your name. Please try again.');
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Welcome to ReLife 👋</Text>
        <Text style={styles.subtitle}>What should we call you?</Text>

        <View style={styles.form}>
          <Text style={styles.label}>Your name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Aarav Sharma"
            placeholderTextColor={colors.textMuted}
            autoFocus
            autoCapitalize="words"
            returnKeyType="done"
            onSubmitEditing={onContinue}
          />

          <ErrorBanner message={error} style={{ marginTop: spacing.md }} />

          <PrimaryButton
            title="Continue"
            onPress={onContinue}
            loading={loading}
            style={{ marginTop: spacing.lg }}
          />
        </View>
      </ScrollView>
      <SimulatedDataTag />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl },
  title: { fontSize: font.h1, fontWeight: '900', color: colors.text, textAlign: 'center' },
  subtitle: {
    fontSize: font.body,
    color: colors.textMuted,
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
    textAlign: 'center',
  },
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
});
