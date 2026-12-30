import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { colors, fonts, spacing, type } from '../theme';

interface SummaryPanelProps {
  rows: { label: string; value: string; tone?: 'success' }[];
  totalLabel: string;
  total: string;
}

/** The money block closing an estimation or an invoice: lines, a rule, the total. */
export default function SummaryPanel({ rows, totalLabel, total }: SummaryPanelProps) {
  return (
    <View style={styles.panel}>
      {rows.map(row => (
        <View key={row.label} style={styles.row}>
          <Text style={[styles.label, row.tone && styles.success]}>{row.label}</Text>
          <Text style={[styles.value, row.tone && styles.success]}>{row.value}</Text>
        </View>
      ))}
      <View style={[styles.row, styles.totalRow]}>
        <Text style={styles.totalLabel}>{totalLabel}</Text>
        <Text style={styles.total}>{total}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: spacing.lg, gap: spacing.sm, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.md },
  label: { fontSize: type.body, color: colors.textMuted },
  value: { fontFamily: fonts.display, fontSize: type.body, fontWeight: '700', color: colors.textPrimary },
  success: { color: colors.success },
  totalRow: { marginTop: spacing.xs, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  totalLabel: { fontFamily: fonts.display, fontSize: type.subtitle, fontWeight: '700', color: colors.textPrimary },
  total: { fontFamily: fonts.display, fontSize: type.heading, fontWeight: '800', letterSpacing: -0.3, color: colors.primary },
});
