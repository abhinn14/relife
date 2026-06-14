import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal, ScrollView, StyleSheet } from 'react-native';

import ProofImage from './ProofImage';
import colors from '../theme/colors';
import { spacing, radius, font } from '../theme/spacing';

// Grid of every proof asset. Each tile shows the image, title and a verified ✓.
// Tapping a tile opens a modal with the larger image + verification_summary.
export default function ProofGallery({ assets = [], style }) {
  const [selected, setSelected] = useState(null);

  return (
    <View style={style}>
      <View style={styles.grid}>
        {assets.map((a) => (
          <TouchableOpacity
            key={a.step_id}
            style={styles.tile}
            activeOpacity={0.85}
            onPress={() => setSelected(a)}
          >
            <View style={styles.thumbWrap}>
              <ProofImage url={a.image_url} title={a.title} />
              {a.verified ? (
                <View style={styles.verifiedPill}>
                  <Text style={styles.verifiedText}>✓</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.tileTitle} numberOfLines={2}>
              {a.title}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Modal
        visible={!!selected}
        transparent
        animationType="fade"
        onRequestClose={() => setSelected(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalImage}>
              <ProofImage url={selected?.image_url} title={selected?.title} showLabel />
            </View>
            <ScrollView style={styles.modalBody}>
              <Text style={styles.modalTitle}>{selected?.title}</Text>
              {selected?.verified ? (
                <Text style={styles.modalVerified}>✓ Verified by ReLife LiveProof</Text>
              ) : null}
              <Text style={styles.modalSummary}>{selected?.verification_summary}</Text>
            </ScrollView>
            <TouchableOpacity style={styles.closeBtn} onPress={() => setSelected(null)}>
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  tile: { width: '33.33%', padding: spacing.xs },
  thumbWrap: { width: '100%', aspectRatio: 1, position: 'relative' },
  verifiedPill: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: colors.green,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedText: { color: '#fff', fontSize: font.tiny, fontWeight: '900' },
  tileTitle: { fontSize: font.tiny, color: colors.textMuted, marginTop: spacing.xs },

  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    width: '100%',
    maxHeight: '80%',
    overflow: 'hidden',
  },
  modalImage: { width: '100%', height: 220, backgroundColor: '#e9edf2' },
  modalBody: { padding: spacing.lg },
  modalTitle: { fontSize: font.h3, fontWeight: '800', color: colors.text },
  modalVerified: { color: colors.green, fontWeight: '700', marginTop: spacing.xs, fontSize: font.small },
  modalSummary: { color: colors.text, marginTop: spacing.sm, fontSize: font.body, lineHeight: 21 },
  closeBtn: {
    padding: spacing.md,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  closeText: { color: colors.accentDark, fontWeight: '800', fontSize: font.body },
});
