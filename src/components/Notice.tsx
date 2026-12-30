import React, { type ComponentProps } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { colors, spacing, tones, type, type Tone } from '../theme';

interface NoticeProps {
  tone: Tone;
  icon: ComponentProps<typeof Ionicons>['name'];
  title?: string;
  message?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** A standing message inside a screen. Anything that comes and goes is a toast instead. */
export default function Notice({ tone, icon, title, message, style, testID }: NoticeProps) {
  const { fg, bg, edge } = tones[tone];
  return (
    <View style={[styles.box, { backgroundColor: bg, borderColor: edge }, style]} testID={testID}>
      <Ionicons name={icon} size={20} color={fg} />
      <View style={styles.text}>
        {title ? <Text style={[styles.title, { color: fg }]}>{title}</Text> : null}
        {message ? <Text style={styles.message}>{message}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: 14, borderWidth: 1 },
  text: { flex: 1, gap: 2 },
  title: { fontSize: type.body, lineHeight: 20, fontWeight: '700' },
  message: { fontSize: type.body, lineHeight: 20, color: colors.textSecondary },
});
