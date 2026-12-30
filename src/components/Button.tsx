import React, { type ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { colors, spacing, type } from '../theme';

type IconName = ComponentProps<typeof Ionicons>['name'];
type Variant = 'primary' | 'secondary' | 'accent' | 'danger' | 'success' | 'ghost';

interface ButtonProps {
  label: string;
  onPress: () => void;
  /** `accent` (orange) is the one action that completes a flow: at most one per screen. */
  variant?: Variant;
  size?: 'sm' | 'md';
  icon?: IconName;
  iconRight?: IconName;
  /** Swaps the content for a spinner and blocks further taps. */
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** Only when the visible label is not enough on its own: two "Verify" buttons in one list. */
  accessibilityLabel?: string;
}

/** The one button. Variants match the web client's `Button.tsx`. */
export default function Button({
  label, onPress, variant = 'primary', size = 'md', icon, iconRight, loading, disabled, style, testID, accessibilityLabel = label,
}: ButtonProps) {
  const { fg, bg, edge } = VARIANTS[variant];
  const inert = loading || disabled;
  const iconSize = size === 'sm' ? 16 : 18;
  return (
    <TouchableOpacity
      style={[styles.base, styles[size], { backgroundColor: bg, borderColor: edge }, inert && styles.inert, style]}
      onPress={onPress}
      disabled={inert}
      activeOpacity={0.8}
      hitSlop={size === 'sm' ? 6 : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!inert, busy: !!loading }}
      testID={testID}
    >
      {loading ? <ActivityIndicator color={fg} size="small" /> : (
        <>
          {icon ? <Ionicons name={icon} size={iconSize} color={fg} /> : null}
          <Text style={[styles.label, size === 'sm' && styles.labelSm, { color: fg }]} numberOfLines={1}>{label}</Text>
          {iconRight ? <Ionicons name={iconRight} size={iconSize} color={fg} /> : null}
        </>
      )}
    </TouchableOpacity>
  );
}

const VARIANTS: Record<Variant, { fg: string; bg: string; edge: string }> = {
  primary: { fg: colors.onPrimary, bg: colors.primary, edge: colors.primary },
  secondary: { fg: colors.textPrimary, bg: 'transparent', edge: colors.borderStrong },
  accent: { fg: colors.onAccent, bg: colors.accent, edge: colors.accent },
  danger: { fg: colors.onPrimary, bg: colors.danger, edge: colors.danger },
  success: { fg: colors.onPrimary, bg: colors.success, edge: colors.success },
  ghost: { fg: colors.textMuted, bg: 'transparent', edge: 'transparent' },
};

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderWidth: 1 },
  md: { minHeight: 48, paddingHorizontal: spacing.xl, paddingVertical: spacing.sm },
  sm: { minHeight: 36, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  inert: { opacity: 0.5 },
  label: { fontSize: type.bodyLarge, fontWeight: '700', flexShrink: 1 },
  labelSm: { fontSize: type.label },
});
