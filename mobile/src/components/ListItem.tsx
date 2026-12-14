import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fontFamily, fontSize, fontWeight, minTouchSize, radius, spacing } from '../theme';

type Props = {
  title: string;
  subtitle?: string;
  onPress: () => void;
};

/**
 * Pressable list row, at least `minTouchSize` high.
 * @param props.title Main text.
 * @param props.subtitle Optional secondary text.
 * @param props.onPress Called on press.
 * @returns A `Pressable` row with the title and subtitle.
 */
export function ListItem({ title, subtitle, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
    >
      <Text style={styles.title}>{title}</Text>
      {subtitle !== undefined && <Text style={styles.subtitle}>{subtitle}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    minHeight: minTouchSize,
    justifyContent: 'center',
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.m,
    borderRadius: radius.m,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.8 },
  title: { color: colors.text, fontFamily, fontSize: fontSize.m, fontWeight: fontWeight.bold },
  subtitle: { color: colors.textMuted, fontFamily, fontSize: fontSize.s },
});
