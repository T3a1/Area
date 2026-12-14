import { Pressable, StyleSheet, Text } from 'react-native';
import { strings } from '../i18n';
import { colors, fontFamily, fontSize, fontWeight, minTouchSize } from '../theme';

/** Visible height of the chip (dp); the touch area is extended to `minTouchSize`. */
const HEIGHT = 36;

/**
 * Keeps the host (and port) of a server address, for display.
 *
 * @param address Normalized address, e.g. `https://area.example.com/api`.
 * @returns The host, e.g. `area.example.com`.
 */
export function serverHost(address: string): string {
  return address.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
}

type Props = {
  address: string;
  onPress: () => void;
};

/**
 * Small pill that shows the current server and lets the user change it.
 *
 * @param props.address Server address in use.
 * @param props.onPress Called to change the server.
 * @returns A `Pressable` reading "<host> · Change".
 */
export function ServerChip({ address, onPress }: Props) {
  const label = `${serverHost(address)} · ${strings.change}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={(minTouchSize - HEIGHT) / 2}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
    >
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    height: HEIGHT,
    paddingHorizontal: 14,
    borderRadius: HEIGHT / 2,
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.8 },
  label: { color: colors.text, fontFamily, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
});
