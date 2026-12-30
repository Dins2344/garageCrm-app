import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { colors, fonts, radius, spacing, type } from '../theme';

interface StepsProps {
  labels: string[];
  /** 1-based. */
  current: number;
}

/** Where a person is in a short wizard: done is green, current is blue. */
export default function Steps({ labels, current }: StepsProps) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`Step ${current} of ${labels.length}: ${labels[current - 1]}`}>
      {labels.map((label, i) => {
        const done = i + 1 < current;
        const active = i + 1 === current;
        return (
          <React.Fragment key={label}>
            {i > 0 ? <View style={[styles.line, (done || active) && styles.done]} /> : null}
            <View style={[styles.dot, done && styles.done, active && styles.active]}>
              {done
                ? <Ionicons name="checkmark" size={14} color={colors.onPrimary} />
                : <Text style={[styles.number, active && styles.numberActive]}>{i + 1}</Text>}
            </View>
            <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>{label}</Text>
          </React.Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  line: { flex: 1, minWidth: spacing.md, height: 2, backgroundColor: colors.border },
  dot: { width: 26, height: 26, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceSunken },
  done: { backgroundColor: colors.success },
  active: { backgroundColor: colors.primary },
  number: { fontFamily: fonts.display, fontSize: type.small, fontWeight: '700', color: colors.textMuted },
  numberActive: { color: colors.onPrimary },
  label: { flexShrink: 1, fontSize: type.label, fontWeight: '500', color: colors.textMuted },
  labelActive: { fontWeight: '700', color: colors.textPrimary },
});
