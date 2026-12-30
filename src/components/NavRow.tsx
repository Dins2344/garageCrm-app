import React, { type ComponentProps, type ReactNode } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { colors, spacing, type } from '../theme';

interface NavRowProps {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  subtitle?: string;
  onPress?: () => void;
  tone?: 'default' | 'success' | 'danger';
  disabled?: boolean;
  /** Replaces the chevron. */
  trailing?: ReactNode;
  /** The last row in a card draws no rule. */
  last?: boolean;
  testID?: string;
}

const ICON_COLOR = { default: colors.primary, success: colors.success, danger: colors.danger };

/** A full-width row that opens another screen. Stack them in a `Card noPadding`. */
export default function NavRow({ icon, title, subtitle, onPress, tone = 'default', disabled, trailing, last, testID }: NavRowProps) {
  return (
    <TouchableOpacity
      style={[styles.row, last && styles.last]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      testID={testID}
    >
      <Ionicons name={icon} size={22} color={disabled ? colors.textFaint : ICON_COLOR[tone]} />
      <View style={styles.text}>
        <Text style={[styles.title, tone === 'danger' && styles.danger, disabled && styles.disabled]}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {trailing ?? <Ionicons name="chevron-forward" size={18} color={colors.borderStrong} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: spacing.md, paddingHorizontal: spacing.lg,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  last: { borderBottomWidth: 0 },
  text: { flex: 1 },
  title: { fontSize: type.subtitle, fontWeight: '600', color: colors.textPrimary },
  subtitle: { fontSize: type.label, color: colors.textMuted, marginTop: 1 },
  danger: { color: colors.danger },
  disabled: { color: colors.textFaint },
});
