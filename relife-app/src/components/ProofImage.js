import React, { useState } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';

import colors from '../theme/colors';
import { radius, font, spacing } from '../theme/spacing';

// image_url may be a real http(s) URL (served by the inspection service) or a
// "mock://..." placeholder in mock mode. For mock:// (or anything non-http) we
// render a styled placeholder instead of a broken <Image>.
function isRealImage(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url);
}

// Pick a friendly placeholder emoji from the item/step title so non-shoe items
// (lamp, backpack, clothing…) don't all render as a shoe.
function placeholderEmoji(title = '') {
  const t = String(title).toLowerCase();
  if (/lamp|light/.test(t)) return '💡';
  if (/bag|backpack|pack/.test(t)) return '🎒';
  if (/shirt|cloth|jacket|dress|apparel/.test(t)) return '👕';
  if (/phone|laptop|electronic|device|camera|head|audio/.test(t)) return '📱';
  if (/shoe|sneaker|sole|footwear/.test(t)) return '👟';
  return '📦';
}

export default function ProofImage({ url, title, style, showLabel = false }) {
  const [failed, setFailed] = useState(false);
  if (isRealImage(url) && !failed) {
    return (
      <Image
        source={{ uri: url }}
        style={[styles.img, style]}
        resizeMode="cover"
        onError={() => setFailed(true)} // network/blocked URL -> themed placeholder
      />
    );
  }
  return (
    <View style={[styles.img, styles.placeholder, style]}>
      <Text style={styles.emoji}>{placeholderEmoji(title)}</Text>
      {showLabel && title ? (
        <Text style={styles.label} numberOfLines={2}>
          {title}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  img: {
    width: '100%',
    height: '100%',
    borderRadius: radius.md,
    backgroundColor: '#e9edf2',
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
  },
  emoji: { fontSize: 30 },
  label: {
    marginTop: spacing.xs,
    fontSize: font.tiny,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
