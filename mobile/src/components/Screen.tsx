import type { ReactNode } from 'react';
import { KeyboardAvoidingView, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { colors, spacing } from '../theme';

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Sides kept clear of the system bars; screens above the tab bar leave out `bottom`. */
  edges?: readonly Edge[];
};

/** By default, every side is kept clear of the system bars. */
const ALL_EDGES: readonly Edge[] = ['top', 'right', 'bottom', 'left'];

/**
 * Root container of a screen: safe area (status and navigation bars), theme background,
 * padding, keyboard avoidance.
 * @param props.children Screen content.
 * @param props.style Optional layout merged over the default.
 * @param props.edges Sides kept clear of the system bars (default: all).
 * @returns A `SafeAreaView` and a `KeyboardAvoidingView` wrapping the content.
 */
export function Screen({ children, style, edges = ALL_EDGES }: Props) {
  return (
    <SafeAreaView style={styles.safeArea} edges={edges}>
      <KeyboardAvoidingView style={[styles.container, style]} behavior="padding">
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  container: {
    flex: 1,
    padding: spacing.xl,
    gap: spacing.m,
    backgroundColor: colors.background,
  },
});
