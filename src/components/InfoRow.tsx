import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { colors, spacing, type } from '../theme';

interface InfoRowProps {
  label: string;
  value?: string | null;
  /** The last row in a card draws no rule. */
  last?: boolean;
}

/** One fact: its label on the left, its value on the right. */
export default function InfoRow({ label, value, last }: InfoRowProps) {
  return (
    <View style={[styles.row, last && styles.last]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value || '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', justifyContent: 'space-between', gap: spacing.lg, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  last: { borderBottomWidth: 0 },
  label: { fontSize: type.body, color: colors.textMuted },
  value: { flex: 1, textAlign: 'right', fontSize: type.body, fontWeight: '600', color: colors.textPrimary },
});
