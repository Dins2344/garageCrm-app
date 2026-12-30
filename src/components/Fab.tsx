import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../theme';

/** Bottom padding for a list that sits under a `Fab`, so its last row can scroll clear. */
export const FAB_CLEARANCE = 56 + spacing.xl * 2;

interface FabProps {
  /** Announced by screen readers: the button has no visible text. */
  label: string;
  onPress: () => void;
  testID?: string;
}

/** The square "add" button at the bottom right of a list. */
export default function Fab({ label, onPress, testID }: FabProps) {
  return (
    <TouchableOpacity style={styles.fab} onPress={onPress} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={label} testID={testID}>
      <Ionicons name="add" size={28} color={colors.onPrimary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute', right: spacing.xl, bottom: spacing.xl, width: 56, height: 56,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary,
  },
});
