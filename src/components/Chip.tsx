import React, { type ReactNode } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Text } from './Text';
import { colors, spacing, type } from '../theme';

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}

/** A square filter toggle. Selection is the ink ground, as on the web's segmented controls. */
export default function Chip({ label, selected, onPress, testID }: ChipProps) {
  return (
    <TouchableOpacity
      style={[styles.chip, selected && styles.chipOn]}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      testID={testID}
    >
      <Text style={[styles.text, selected && styles.textOn]} numberOfLines={1}>{label}</Text>
    </TouchableOpacity>
  );
}

/** One horizontally scrolling line of chips. */
export function ChipRow({ children, testID }: { children: ReactNode; testID?: string }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.row}
      keyboardShouldPersistTaps="handled"
      testID={testID}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // ScrollView defaults to flexGrow 1 / flexShrink 1. Left alone, a list below
  // (which grows) squashes this row until the chips are clipped.
  scroll: { flexGrow: 0, flexShrink: 0 },
  row: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, alignItems: 'center', gap: spacing.sm },
  chip: {
    flexShrink: 0, minHeight: 40, justifyContent: 'center', paddingHorizontal: 14,
    borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  text: { fontSize: type.label, fontWeight: '600', color: colors.textSecondary },
  textOn: { color: colors.onInk },
});
