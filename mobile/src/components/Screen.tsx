import type { ReactNode } from 'react';
import { KeyboardAvoidingView, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { colors, spacing } from '../theme';

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Root container of a screen: theme background, padding, keyboard avoidance.
 * @param props.children Screen content.
 * @param props.style Optional layout merged over the default.
 * @returns A `KeyboardAvoidingView` wrapping the content.
 */
export function Screen({ children, style }: Props) {
  return (
    <KeyboardAvoidingView style={[styles.container, style]} behavior="padding">
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.xl,
    gap: spacing.m,
    backgroundColor: colors.background,
  },
});
