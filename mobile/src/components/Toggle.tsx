import { Pressable, StyleSheet, View } from 'react-native';
import { colors, minTouchSize } from '../theme';

/** Size of the visible track (dp); the touch area is extended to `minTouchSize`. */
const WIDTH = 48;
const HEIGHT = 28;
const THUMB = 20;
const PADDING = (HEIGHT - THUMB) / 2;

type Props = {
  /** Accessible name, e.g. the workflow name. */
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
};

/**
 * On/off switch drawn as a pill: black track with the thumb on the right when on,
 * grey track with the thumb on the left when off.
 *
 * @param props.label Accessible name.
 * @param props.value `true` when on.
 * @param props.onChange Called with the new value on press.
 * @param props.disabled Dims the switch and ignores presses.
 * @returns A `Pressable` with the `switch` role.
 */
export function Toggle({ label, value, onChange, disabled = false }: Props) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      hitSlop={(minTouchSize - HEIGHT) / 2}
      style={[
        styles.track,
        value ? styles.on : styles.off,
        disabled && styles.disabled,
      ]}
    >
      <View style={styles.thumb} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: WIDTH,
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    padding: PADDING,
    flexDirection: 'row',
  },
  on: { backgroundColor: colors.primary, justifyContent: 'flex-end' },
  off: { backgroundColor: colors.disabled, justifyContent: 'flex-start' },
  disabled: { opacity: 0.5 },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: colors.onPrimary,
  },
});
