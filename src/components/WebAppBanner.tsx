import React, { useState, useEffect, useCallback } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { openWebApp } from '../utils/webApp';
// The key lives in utils/constants.ts, not here: sign-out clears every key in
// SESSION_STORAGE_KEYS, and AuthContext importing a storage key from a
// component was a layering inversion waiting to be missed.
import { WEB_BANNER_DISMISSED_KEY } from '../utils/constants';
import { colors } from '../theme';


/**
 * Small nudge pointing users at the web app for functionality that isn't
 * (yet) on mobile. Dismissal is persisted so it doesn't reappear once closed.
 */
export default function WebAppBanner() {
  // null = not yet loaded from storage — kept hidden until we know, so a
  // previously-dismissed banner doesn't flash on screen before hiding again.
  const [dismissed, setDismissed] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(WEB_BANNER_DISMISSED_KEY).then(v => setDismissed(v === 'true'));
  }, []);

  const handleDismiss = useCallback(() => {
    setDismissed(true);
    AsyncStorage.setItem(WEB_BANNER_DISMISSED_KEY, 'true');
  }, []);

  if (dismissed !== false) return null;

  return (
    <View style={s.banner} testID="web-app-banner">
      <TouchableOpacity style={s.content} onPress={openWebApp} activeOpacity={0.8}>
        <Ionicons name="globe-outline" size={22} color={colors.primary} />
        <View style={s.textWrap}>
          <Text style={s.title}>More on the web</Text>
          <Text style={s.subtitle}>Reports, bulk actions & more</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
      </TouchableOpacity>
      <TouchableOpacity
        onPress={handleDismiss}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        style={s.closeBtn}
        testID="web-app-banner-dismiss"
        accessibilityLabel="Dismiss"
      >
        <Ionicons name="close" size={18} color={colors.textFaint} />
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  banner: { 
    flexDirection: 'row', alignItems: 'center', marginBottom: 16, paddingRight: 8,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  subtitle: { fontSize: 13, color: colors.textMuted, marginTop: 1 },
  closeBtn: {
    padding: 6,
  },
});
