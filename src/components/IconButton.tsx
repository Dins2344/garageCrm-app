import React, { type ComponentProps } from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

interface IconButtonProps {
  icon: ComponentProps<typeof Ionicons>['name'];
  /** Announced by screen readers: the button has no visible text. */
  label: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
  testID?: string;
}

/** A quiet icon action inside a row or card: edit, delete, remove. */
export default function IconButton({ icon, label, onPress, tone = 'default', testID }: IconButtonProps) {
  return (
    <TouchableOpacity style={styles.button} onPress={onPress} hitSlop={4} accessibilityRole="button" accessibilityLabel={label} testID={testID}>
      <Ionicons name={icon} size={19} color={tone === 'danger' ? colors.danger : colors.textMuted} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
