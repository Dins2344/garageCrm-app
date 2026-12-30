import React, { type ComponentProps, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { colors, fonts, spacing, type } from '../theme';

interface IdentityPanelProps {
  title: string;
  subtitle?: string;
  /** A person shows their initial; a thing shows an icon. */
  initial?: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** `InkTag`s, under the subtitle. */
  tags?: ReactNode;
  action?: ReactNode;
}

/** The ink band naming who or what a screen is about, as on web's Settings and vehicle pages. */
export default function IdentityPanel({ title, subtitle, initial, icon, tags, action }: IdentityPanelProps) {
  return (
    <View style={styles.panel}>
      <View style={styles.mark}>
        {icon ? <Ionicons name={icon} size={26} color={colors.onInk} /> : <Text style={styles.initial}>{initial}</Text>}
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        {tags ? <View style={styles.tags}>{tags}</View> : null}
      </View>
      {action}
    </View>
  );
}

export function InkTag({ label, accent }: { label: string; accent?: boolean }) {
  return (
    <View style={[styles.tag, accent && styles.tagAccent]}>
      <Text style={[styles.tagText, accent && styles.tagTextAccent]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.xl, marginBottom: spacing.lg, backgroundColor: colors.ink },
  mark: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.inkPanel, borderWidth: 1, borderColor: colors.inkRule },
  initial: { fontFamily: fonts.display, fontSize: type.display, fontWeight: '700', color: colors.onInk },
  text: { flex: 1 },
  title: { fontFamily: fonts.display, fontSize: type.heading, fontWeight: '800', letterSpacing: -0.3, color: colors.onInk },
  subtitle: { fontSize: type.body, lineHeight: 20, color: colors.onInkMuted, marginTop: 2 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  tag: { flexShrink: 1, paddingHorizontal: spacing.sm, paddingVertical: 3, backgroundColor: colors.inkPanel, borderWidth: 1, borderColor: colors.inkRule },
  tagAccent: { backgroundColor: colors.accent, borderColor: colors.accent },
  tagText: { fontSize: type.caption, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4, color: colors.onInk },
  tagTextAccent: { color: colors.onAccent },
});
