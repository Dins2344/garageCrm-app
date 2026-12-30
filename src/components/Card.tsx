import React, { type ComponentProps, type ReactNode } from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { colors, fonts, spacing, type } from '../theme';

interface CardProps {
  children: ReactNode;
  /** Draws a ruled header row above the body. */
  title?: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  action?: ReactNode;
  /** For a body whose rows run edge to edge. */
  noPadding?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** A flat, square panel on the bone ground. Depth is the one-pixel rule, never a shadow. */
export default function Card({ children, title, icon, action, noPadding, style, testID }: CardProps) {
  return (
    <View style={[styles.card, style]} testID={testID}>
      {title ? (
        <View style={styles.header}>
          {icon ? <Ionicons name={icon} size={18} color={colors.primary} /> : null}
          <Text style={styles.title} accessibilityRole="header">{title}</Text>
          {action}
        </View>
      ) : null}
      <View style={!noPadding && styles.body}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.lg },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 52,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  title: { flex: 1, fontFamily: fonts.display, fontSize: type.subtitle, fontWeight: '700', letterSpacing: -0.2, color: colors.textPrimary },
  body: { padding: spacing.lg },
});
