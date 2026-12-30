import React, { type ComponentProps } from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { colors, fonts, spacing, type } from '../theme';

interface EmptyStateProps {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  message?: string;
}

export default function EmptyState({ icon, title, message }: EmptyStateProps) {
  return (
    <View style={styles.wrap}>
      <Ionicons name={icon} size={40} color={colors.borderStrong} />
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: spacing.xl },
  title: { fontFamily: fonts.display, fontSize: type.subtitle, fontWeight: '700', color: colors.textPrimary, marginTop: spacing.md, textAlign: 'center' },
  message: { fontSize: type.body, lineHeight: 20, color: colors.textMuted, marginTop: spacing.xs, textAlign: 'center' },
});
