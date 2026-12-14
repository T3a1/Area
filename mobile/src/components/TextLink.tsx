import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fontFamily, fontSize, fontWeight, minTouchSize } from '../theme';

type Props = {
  title: string;
  onPress: () => void;
};

/**
 * Underlined text that acts as a button, for secondary actions.
 *
 * @param props.title Text of the link.
 * @param props.onPress Called when the link is pressed.
 * @returns A `Pressable` at least `minTouchSize` high.
 */
export function TextLink({ title, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Text style={styles.title}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: minTouchSize, justifyContent: 'center', alignSelf: 'center' },
  pressed: { opacity: 0.6 },
  title: {
    color: colors.text,
    fontFamily,
    fontSize: fontSize.ms,
    fontWeight: fontWeight.bold,
    textDecorationLine: 'underline',
  },
});
