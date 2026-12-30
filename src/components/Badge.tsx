import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from './Text';
import { spacing, tones, type, type Tone } from '../theme';

/** Status value to tone. Job, payment and request statuses read the same on web (`Badge.tsx`). */
const STATUS_TONE: Record<string, Tone> = {
  new: 'info',
  estimation_sent: 'warning',
  approved: 'success',
  in_progress: 'info',
  quality_check: 'purple',
  ready_for_pickup: 'teal',
  delivered: 'success',
  cancelled: 'danger',
  paid: 'success',
  partial: 'warning',
  unpaid: 'danger',
  pending: 'warning',
  rejected: 'danger',
  withdrawn: 'neutral',
};

export const statusTone = (status: string | undefined): Tone => STATUS_TONE[status ?? ''] ?? 'neutral';

interface BadgeProps {
  label: string;
  /** A status value; picks the tone. Pass `tone` instead for anything that is not a status. */
  status?: string;
  tone?: Tone;
  testID?: string;
}

export default function Badge({ label, status, tone = statusTone(status), testID }: BadgeProps) {
  const { fg, bg, edge } = tones[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg, borderColor: edge }]} testID={testID}>
      <Text style={[styles.text, { color: fg }]} numberOfLines={1}>{label.replace(/_/g, ' ')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', flexShrink: 0, borderWidth: 1, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  text: { fontSize: type.caption, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
});
