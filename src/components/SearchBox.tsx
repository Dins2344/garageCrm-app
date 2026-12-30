import React from 'react';
import { StyleSheet, TouchableOpacity, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TextInput } from './Text';
import { colors, spacing, type } from '../theme';

interface SearchBoxProps extends Omit<TextInputProps, 'style'> {
  containerStyle?: StyleProp<ViewStyle>;
}

export default function SearchBox({ containerStyle, ...input }: SearchBoxProps) {
  return (
    <View style={[styles.box, containerStyle]}>
      <Ionicons name="search" size={18} color={colors.textFaint} />
      <TextInput {...input} style={styles.input} placeholderTextColor={colors.textFaint} accessibilityLabel={input.accessibilityLabel ?? input.placeholder} />
      {input.value ? (
        <TouchableOpacity onPress={() => input.onChangeText?.('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
          <Ionicons name="close" size={18} color={colors.textMuted} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md,
    borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface,
  },
  input: { flex: 1, height: 46, fontSize: type.bodyLarge, color: colors.textPrimary },
});
