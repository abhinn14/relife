import React, { useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';

import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

const LENGTH = 6;

// 6 visual boxes backed by a single hidden TextInput (number-pad). Tapping anywhere
// focuses the input. Calls onChange(value) and onComplete(value) when full.
export default function OtpInput({ value = '', onChange, onComplete, autoFocus = true }) {
  const inputRef = useRef(null);
  const [focused, setFocused] = useState(false);

  const handleChange = (text) => {
    const digits = text.replace(/[^0-9]/g, '').slice(0, LENGTH);
    onChange?.(digits);
    if (digits.length === LENGTH) onComplete?.(digits);
  };

  const cells = Array.from({ length: LENGTH });

  return (
    <Pressable onPress={() => inputRef.current?.focus()} style={styles.wrap}>
      {cells.map((_, i) => {
        const char = value[i] || '';
        const isCurrent = focused && i === value.length;
        return (
          <View
            key={i}
            style={[styles.cell, (char || isCurrent) && styles.cellActive, isCurrent && styles.cellFocused]}
          >
            <Text style={styles.cellText}>{char}</Text>
          </View>
        );
      })}
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={handleChange}
        keyboardType="number-pad"
        maxLength={LENGTH}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.hiddenInput}
        caretHidden
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', justifyContent: 'space-between' },
  cell: {
    width: 48,
    height: 56,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellActive: { borderColor: colors.accent },
  cellFocused: { borderColor: colors.accent, backgroundColor: '#fff7ec' },
  cellText: { fontSize: font.h2, fontWeight: '700', color: colors.text },
  // The input sits invisibly over the cells to capture keystrokes.
  hiddenInput: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    opacity: 0,
  },
});
