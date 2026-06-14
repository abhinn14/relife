import React from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';

import colors from '../theme/colors';
import { spacing, font } from '../theme/spacing';

// Shown while AuthContext bootstraps the token from AsyncStorage. The navigator
// swaps to Home or PhoneLogin automatically once `bootstrapping` is false.
export default function SplashScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.logo}>ReLife</Text>
      <Text style={styles.tagline}>Second Life Commerce</Text>
      <ActivityIndicator color={colors.accent} style={{ marginTop: spacing.xl }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  logo: { color: '#fff', fontSize: 44, fontWeight: '900', letterSpacing: 1 },
  tagline: { color: colors.accent, fontSize: font.body, fontWeight: '700', marginTop: spacing.xs },
});
