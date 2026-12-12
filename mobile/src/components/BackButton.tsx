import { Pressable, StyleSheet, View } from 'react-native';
import { strings } from '../i18n';
import { colors, minTouchSize } from '../theme';

/** Visible size of the round button (dp); the touch area is extended to `minTouchSize`. */
const SIZE = 44;

type Props = { onPress: () => void };

/**
 * Round "back" button with a chevron, for the top left of a screen.
 *
 * @param props.onPress Called when the button is pressed.
 * @returns A `Pressable` announced as "Back".
 */
export function BackButton({ onPress }: Props) {
  const slop = (minTouchSize - SIZE) / 2;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={strings.back}
      hitSlop={slop}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <View style={styles.chevron} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.8 },
  // A square with two borders, turned 45° to point left.
  chevron: {
    width: 11,
    height: 11,
    marginLeft: 4,
    borderLeftWidth: 2.2,
    borderBottomWidth: 2.2,
    borderColor: colors.text,
    transform: [{ rotate: '45deg' }],
  },
});
