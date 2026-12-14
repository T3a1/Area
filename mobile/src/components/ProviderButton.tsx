import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontFamily, fontSize, fontWeight, minTouchSize, radius, spacing } from '../theme';

type Props = {
  title: string;
  /** Logo of the provider, drawn on a white square at the start. */
  logo: ReactNode;
  /** Background color (a pastel of the theme). */
  color: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
};

/**
 * "Continue with …" button of the login screen (mockup `C-Login`): pastel, 48 dp high,
 * provider logo on a white square.
 *
 * @param props.title Label, also the accessible name.
 * @param props.logo Provider logo.
 * @param props.color Background color.
 * @param props.onPress Called on press.
 * @param props.disabled Greys out the button and ignores presses.
 * @param props.loading Shows a spinner instead of the logo, reports busy and ignores presses.
 * @returns A `Pressable` with the logo and the title.
 */
export function ProviderButton({ title, logo, color, onPress, disabled = false, loading = false }: Props) {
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
        { backgroundColor: color },
        inactive && styles.inactive,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.mark}>
        {loading ? <ActivityIndicator size="small" color={colors.primary} /> : logo}
      </View>
      <Text style={styles.title}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: minTouchSize,
    borderRadius: radius.m,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
  },
  mark: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: colors.text, fontFamily, fontSize: fontSize.ms, fontWeight: fontWeight.bold },
  inactive: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
});
