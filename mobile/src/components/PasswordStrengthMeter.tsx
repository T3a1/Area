import { StyleSheet, Text, View } from 'react-native';
import { PASSWORD_MIN_LENGTH, passwordStrength } from '../auth/password';
import { strings } from '../i18n';
import { colors, fontFamily, fontSize, spacing } from '../theme';

/** Bar color for each score from 1 to 4. */
const BAR_COLORS = [colors.danger, colors.warning, colors.accent, colors.success];

/** Label for each score from 1 to 4. */
const LABELS = [
  strings.passwordWeak,
  strings.passwordMedium,
  strings.passwordGood,
  strings.passwordExcellent,
];

type Props = { password: string };

/**
 * Four bars and a label that show how strong a password is.
 * Below the minimum length, the label gives the length rule instead.
 *
 * @param props.password Password typed by the user.
 * @returns The meter; only the label is read by screen readers.
 */
export function PasswordStrengthMeter({ password }: Props) {
  const score = passwordStrength(password);
  const label =
    password.length < PASSWORD_MIN_LENGTH ? strings.passwordMinLength : LABELS[score - 1];
  return (
    <View style={styles.container}>
      <View style={styles.bars} importantForAccessibility="no-hide-descendants">
        {[0, 1, 2, 3].map((index) => (
          <View
            key={index}
            testID="strength-bar"
            style={[
              styles.bar,
              { backgroundColor: index < score ? BAR_COLORS[score - 1] : colors.track },
            ]}
          />
        ))}
      </View>
      <Text style={styles.label} accessibilityLiveRegion="polite">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.s },
  bars: { flexDirection: 'row', gap: spacing.xs },
  bar: { flex: 1, height: 6, borderRadius: 3 },
  label: { color: colors.textMuted, fontFamily, fontSize: fontSize.xs },
});
