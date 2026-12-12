import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { colors, controlHeight, fontSize, fontWeight, radius, spacing } from '../theme';

type Props = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
};

/**
 * Primary button, `controlHeight.button` high.
 * @param props.title Label, also the accessible name.
 * @param props.onPress Called on press.
 * @param props.disabled Greys out the button and ignores presses.
 * @param props.loading Shows a spinner, reports busy and ignores presses.
 * @returns A `Pressable` with the title or a spinner.
 */
export function AppButton({ title, onPress, disabled = false, loading = false }: Props) {
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        inactive && styles.inactive,
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.onPrimary} />
      ) : (
        <Text style={styles.title}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: controlHeight.button,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.l,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  inactive: { backgroundColor: colors.disabled },
  pressed: { opacity: 0.8 },
  title: { color: colors.onPrimary, fontSize: fontSize.ml, fontWeight: fontWeight.bold },
});
