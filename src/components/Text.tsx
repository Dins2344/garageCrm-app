import React from 'react';
import {
  Text as RNText, TextInput as RNTextInput, StyleSheet,
  type TextProps, type TextInputProps,
} from 'react-native';
import { fonts } from '../theme';

/**
 * The app's `Text` and `TextInput`. React Native has no inherited default font,
 * so a `<Text>` imported from `react-native` renders in the phone's system face
 * beside everything else in Outfit. ESLint blocks that import outside this file.
 *
 * Headings and figures opt in to the display face with `fontFamily: fonts.display`.
 */
export function Text({ style, ...props }: TextProps) {
  return <RNText {...props} style={[styles.base, style]} />;
}

export function TextInput({ style, ...props }: TextInputProps) {
  return <RNTextInput {...props} style={[styles.base, style]} />;
}

const styles = StyleSheet.create({
  base: { fontFamily: fonts.body },
});
