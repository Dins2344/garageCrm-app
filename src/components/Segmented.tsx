import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from './Text';
import { colors, spacing, type } from '../theme';

interface SegmentedProps<T extends string | number> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Two or three exclusive views of the same thing, sharing one ruled frame. */
export default function Segmented<T extends string | number>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <View style={styles.frame}>
      {options.map(o => {
        const selected = o.value === value;
        return (
          <TouchableOpacity
            key={o.value}
            style={[styles.segment, selected && styles.selected]}
            onPress={() => onChange(o.value)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <Text style={[styles.text, selected && styles.textSelected]} numberOfLines={1}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flexDirection: 'row', borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface },
  segment: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm },
  selected: { backgroundColor: colors.ink },
  text: { fontSize: type.body, fontWeight: '600', color: colors.textSecondary },
  textSelected: { color: colors.onInk },
});
