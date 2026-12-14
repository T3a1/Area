import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { colors, controlHeight, fontFamily, fontSize, fontWeight, radius, spacing } from '../theme';

type Props = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  /** `primary`: black, for the main action. `outline`: white with a black border. */
  variant?: 'primary' | 'outline';
};

/**
 * Button, `controlHeight.button` high: black (primary) or outlined.
 * @param props.title Label, also the accessible name.
 * @param props.onPress Called on press.
 * @param props.disabled Greys out the button and ignores presses.
 * @param props.loading Shows a spinner, reports busy and ignores presses.
 * @param props.variant `primary` (default) or `outline`.
 * @returns A `Pressable` with the title or a spinner.
 */
export function AppButton({
  title,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary',
}: Props) {
  const inactive = disabled || loading;
  const outline = variant === 'outline';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        outline && styles.outline,
        inactive && (outline ? styles.inactiveOutline : styles.inactive),
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={outline ? colors.primary : colors.onPrimary} />
      ) : (
        <Text style={[styles.title, outline && styles.outlineTitle]}>{title}</Text>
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
  outline: { backgroundColor: colors.background, borderWidth: 2, borderColor: colors.primary },
  inactive: { backgroundColor: colors.disabled },
  inactiveOutline: { borderColor: colors.disabled },
  pressed: { opacity: 0.8 },
  title: { color: colors.onPrimary, fontFamily, fontSize: fontSize.ml, fontWeight: fontWeight.bold },
  outlineTitle: { color: colors.primary },
});
