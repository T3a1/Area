import { StyleSheet, Text } from 'react-native';
import { colors, fontFamily, fontSize } from '../theme';

type Props = { children: string };

/**
 * Error text, announced by screen readers when it appears.
 * @param props.children Message to show.
 * @returns A `Text` with the `alert` role.
 */
export function ErrorMessage({ children }: Props) {
  return (
    <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  error: { color: colors.danger, fontFamily, fontSize: fontSize.m },
});
