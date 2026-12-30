import React, { useState, ComponentProps } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import BottomSheet from './BottomSheet';
import SearchBox from './SearchBox';
import { colors, radius } from '../theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export interface PickerOption {
  value: string;
  label: string;
  icon?: IconName;
  color?: string;
}

export interface BottomSheetPickerProps {
  label?: string;
  options: PickerOption[];
  selectedValue?: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  searchable?: boolean;
}

/**
 * Reusable bottom-sheet picker that replaces @react-native-picker/picker.
 * The sheet itself — scrim, rise, mount-through-close, minimum height — is
 * `BottomSheet`; this file is the trigger and the option list.
 */
export default function BottomSheetPicker({
  label, options, selectedValue, onValueChange,
  placeholder = 'Select...', required, disabled, searchable
}: BottomSheetPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const openSheet = () => setOpen(true);

  const closeSheet = () => {
    setOpen(false);
    setQuery('');
  };

  const selected = options.find(o => o.value === selectedValue);

  const filtered = searchable && query
    ? options.filter(o => o.label.toLowerCase().includes(query.toLowerCase()))
    : options;

  const handleSelect = (val: string) => {
    onValueChange(val);
    closeSheet();
  };

  return (
    <View style={styles.wrapper}>
      {label ? (
        <Text style={styles.label}>{label}{required ? ' *' : ''}</Text>
      ) : null}

      <TouchableOpacity
        style={[styles.trigger, disabled && styles.triggerDisabled]}
        onPress={() => !disabled && openSheet()}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityState={{ disabled: !!disabled, expanded: open }}
      >
        {selected?.icon ? (
          <Ionicons name={selected.icon} size={18} color={selected.color || colors.primary} />
        ) : null}

        {selected?.color && !selected.icon ? (
          <View style={[styles.dot, { backgroundColor: selected.color }]} />
        ) : null}

        <Text style={[styles.triggerText, !selected && styles.placeholder]} numberOfLines={1}>
          {selected ? selected.label : placeholder}
        </Text>

        <Ionicons name="chevron-down" size={18} color={colors.textFaint} />
      </TouchableOpacity>

      <BottomSheet
        visible={open}
        onClose={closeSheet}
        title={label || 'Select Option'}
        maxHeight="65%"
        bodyStyle={styles.list}
      >
        {searchable ? (
          <SearchBox
            containerStyle={styles.searchRow}
            value={query}
            onChangeText={setQuery}
            placeholder="Search..."
            autoFocus
          />
        ) : null}

        {filtered.map(opt => {
          const isSelected = opt.value === selectedValue;
          return (
            <TouchableOpacity
              key={opt.value}
              style={[styles.option, isSelected && styles.optionSelected]}
              onPress={() => handleSelect(opt.value)}
              activeOpacity={0.6}
            >
              {opt.icon ? (
                <Ionicons name={opt.icon} size={18} color={opt.color || colors.primary} />
              ) : opt.color ? (
                <View style={[styles.dot, { backgroundColor: opt.color }]} />
              ) : null}

              <Text style={[styles.optLabel, isSelected && styles.optLabelSelected]}>
                {opt.label}
              </Text>

              {isSelected && (
                <Ionicons name="checkmark" size={20} color={colors.primary} />
              )}
            </TouchableOpacity>
          );
        })}
        {filtered.length === 0 && (
          <Text style={styles.emptyText}>No options found</Text>
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 2 },
  label: { fontSize: 14, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 },

  trigger: { 
    flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, paddingHorizontal: 14,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong,
  },
  triggerDisabled: { opacity: 0.5 },
  triggerText: { flex: 1, fontSize: 15, color: colors.textPrimary },
  placeholder: { color: colors.textFaint },

  dot: { width: 10, height: 10, borderRadius: radius.full },

  searchRow: { marginHorizontal: 20, marginBottom: 12 },

  list: { paddingHorizontal: 0, paddingTop: 12, paddingBottom: 40 },
  option: { 
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingVertical: 12, paddingHorizontal: 20,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  optionSelected: { backgroundColor: colors.surfaceMuted },
  optLabel: { flex: 1, fontSize: 15, color: colors.textSecondary, fontWeight: '500' },
  optLabelSelected: { color: colors.primary, fontWeight: '700' },
  emptyText: { textAlign: 'center', color: colors.textFaint, marginTop: 32, fontSize: 14 },
});
