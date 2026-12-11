import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors, fontSize, fontWeight, minTouchSize, radius, spacing } from '../theme';

type Props = Omit<TextInputProps, 'style' | 'accessibilityLabel' | 'placeholderTextColor'> & {
  label: string;
};

/**
 * Text field with a visible label and theme colors. Other props
 * (`value`, `onChangeText`, …) are passed to `TextInput`.
 * @param props.label Visible label, also the accessible name.
 * @returns The label above a `TextInput`.
 */
export function AppTextInput({ label, ...inputProps }: Props) {
  return (
    <View style={styles.container}>
      {/* Hidden from screen readers: the field already announces the label. */}
      <Text style={styles.label} importantForAccessibility="no-hide-descendants">
        {label}
      </Text>
      <TextInput
        {...inputProps}
        accessibilityLabel={label}
        placeholderTextColor={colors.border}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  label: { color: colors.text, fontSize: fontSize.s, fontWeight: fontWeight.bold },
  input: {
    minHeight: minTouchSize,
    paddingHorizontal: spacing.m,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.s,
    color: colors.text,
    backgroundColor: colors.background,
    fontSize: fontSize.m,
  },
});
