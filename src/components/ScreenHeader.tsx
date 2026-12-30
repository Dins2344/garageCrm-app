import React, { type ComponentProps, type ReactNode } from 'react';
import { StyleSheet, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CONTENT_MAX_WIDTH, TABLET_BREAKPOINT } from './ResponsiveScreen';
import { Text } from './Text';
import { colors, fonts, spacing, type } from '../theme';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBack: () => void;
  /** `close` for a screen that is a task being abandoned, not a place being left. */
  backIcon?: ComponentProps<typeof Ionicons>['name'];
  action?: ReactNode;
}

/** The header for screens that hide the navigator's own. Same look, same height. */
export default function ScreenHeader({ title, subtitle, onBack, backIcon = 'arrow-back', action }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // On a tablet this sits inside ResponsiveScreen's centred column. The band
  // bleeds to the screen edges like a native header; the padding puts the
  // buttons back inside the column, where Android still delivers their taps.
  const bleed = width >= TABLET_BREAKPOINT ? (width - CONTENT_MAX_WIDTH) / 2 : 0;
  return (
    <View style={[styles.header, { paddingTop: insets.top, marginHorizontal: -bleed, paddingLeft: bleed + spacing.xs, paddingRight: bleed + spacing.md }]}>
      <TouchableOpacity onPress={onBack} style={styles.back} accessibilityRole="button" accessibilityLabel={backIcon === 'close' ? 'Close' : 'Back'}>
        <Ionicons name={backIcon} size={24} color={colors.textPrimary} />
      </TouchableOpacity>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
    backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  back: { width: 48, height: 56, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  title: { fontFamily: fonts.display, fontSize: type.title, fontWeight: '700', letterSpacing: -0.2, color: colors.textPrimary },
  subtitle: { fontSize: type.label, color: colors.textMuted },
});
