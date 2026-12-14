import { StyleSheet, Text, View } from 'react-native';
import { colors, fontFamily, fontWeight, radius } from '../theme';

/** Stroke width of the envelope (dp). */
const STROKE = 6;

/**
 * Yellow card with an envelope and a check badge, drawn with plain views.
 * Decorative only: hidden from screen readers.
 *
 * @returns The illustration of the "check your inbox" screen.
 */
export function MailIllustration() {
  return (
    <View style={styles.card} importantForAccessibility="no-hide-descendants">
      <View style={styles.square} />
      <View style={styles.circle} />
      <View style={styles.envelope}>
        <View style={styles.body}>
          <View style={[styles.flap, styles.flapLeft]} />
          <View style={[styles.flap, styles.flapRight]} />
        </View>
        <View style={styles.badge}>
          <Text style={styles.check}>✓</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 300,
    borderRadius: radius.xxxl,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  square: {
    position: 'absolute',
    left: 24,
    top: 24,
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: colors.violet,
  },
  circle: {
    position: 'absolute',
    right: 28,
    bottom: 28,
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.mint,
  },
  envelope: { width: 150, height: 120 },
  body: {
    position: 'absolute',
    left: 8,
    top: 12,
    width: 134,
    height: 96,
    borderWidth: STROKE,
    borderRadius: 18,
    borderColor: colors.text,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  // Each half of the flap is a bar turned around its center, meeting the other in the middle.
  flap: {
    position: 'absolute',
    top: 24,
    width: 76,
    height: STROKE,
    borderRadius: STROKE / 2,
    backgroundColor: colors.text,
  },
  flapLeft: { left: -7.5, transform: [{ rotate: '37deg' }] },
  flapRight: { right: -7.5, transform: [{ rotate: '-37deg' }] },
  badge: {
    position: 'absolute',
    left: 114,
    top: 4,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
  },
  check: { color: colors.yellow, fontFamily, fontSize: 16, fontWeight: fontWeight.heavy },
});
