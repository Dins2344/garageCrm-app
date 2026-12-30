import React, { ComponentProps } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import type { ToastConfig, ToastConfigParams } from 'react-native-toast-message';
import { SHEET_MAX_WIDTH } from './ResponsiveScreen';
import { colors, palette } from '../theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

interface Variant {
  accent: string;
  icon: IconName;
}

// Toasts sit on ink, as on web, so the accents are the lit ends of each hue.
const VARIANTS: Record<string, Variant> = {
  success: { accent: palette.emerald500, icon: 'checkmark-circle' },
  error:   { accent: palette.red400, icon: 'alert-circle' },
  info:    { accent: palette.blue400, icon: 'information-circle' },
  warning: { accent: palette.amber500, icon: 'warning' },
};

// Fallback headline when a caller supplied only one string. Deliberately
// neutral — roughly half the error toasts are validation prompts ("Please
// select a customer"), for which a heavier "Something went wrong" would
// read as contradictory.
const DEFAULT_TITLES: Record<string, string> = {
  success: 'Success',
  error: 'Error',
  info: 'Heads up',
  warning: 'Warning',
};

interface ThemedToastProps extends ToastConfigParams<unknown> {
  variant: keyof typeof VARIANTS;
}

function ThemedToast({ text1, text2, variant, hide }: ThemedToastProps) {
  const v = VARIANTS[variant] ?? VARIANTS.info;

  // Most call sites pass a single string. Rather than require all of them to
  // be rewritten, treat a lone string as the *detail* and headline it with the
  // variant's default title — so every toast reads as title + message. Callers
  // that pass both keep full control (text1 = title, text2 = detail).
  const title = text2 ? text1 : DEFAULT_TITLES[variant];
  const message = text2 ?? text1;

  return (
    <View style={styles.card}>
      <Ionicons name={v.icon} size={22} color={v.accent} />

      <View style={styles.textWrap}>
        {title ? (
          // Title stays on one line; the detail below carries the specifics.
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
        ) : null}
        {message ? (
          // Generous line budget so server messages (e.g. "This vehicle
          // already has an open job card (JC-…)") are shown in full rather
          // than being clipped mid-sentence.
          <Text style={styles.message} numberOfLines={4}>{message}</Text>
        ) : null}
      </View>

      <TouchableOpacity
        onPress={() => hide()}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        style={styles.closeBtn}
        accessibilityLabel="Dismiss notification"
      >
        <Ionicons name="close" size={18} color={colors.onInkMuted} />
      </TouchableOpacity>
    </View>
  );
}

/**
 * Themed replacement for react-native-toast-message's default toasts.
 *
 * Must be passed to every <Toast /> instance — the app root plus the
 * modal-scoped ones (RN Modals render above the root toast, so screens with
 * modals mount their own). See App.tsx and the `<Toast config={toastConfig} />`
 * usages in the modal screens.
 */
export const toastConfig: ToastConfig = {
  success: props => <ThemedToast {...props} variant="success" />,
  error: props => <ThemedToast {...props} variant="error" />,
  info: props => <ThemedToast {...props} variant="info" />,
  warning: props => <ThemedToast {...props} variant="warning" />,
};

const styles = StyleSheet.create({
  card: { 
    flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 12,
    width: '92%', maxWidth: SHEET_MAX_WIDTH, minHeight: 56, paddingVertical: 12, paddingHorizontal: 14,
    backgroundColor: colors.ink, borderWidth: 1, borderColor: colors.inkRule,
  },
  textWrap: { flex: 1 },
  title: { fontSize: 14, fontWeight: '700', color: colors.onInk },
  message: { fontSize: 13, color: colors.onInkMuted, lineHeight: 18, marginTop: 2 },
  closeBtn: {
    padding: 4,
  },
});
