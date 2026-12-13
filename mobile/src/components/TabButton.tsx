import type { ComponentType } from 'react';
import { Pressable, StyleSheet, type PressableProps } from 'react-native';
import { colors, minTouchSize } from '../theme';
import type { TabIconProps } from './TabIcons';

/** Color of the bar behind the tabs, and of an inactive tab. */
export const TAB_BAR_COLOR = colors.surface;
/** Color of the icon of an inactive tab. */
const INACTIVE_ICON = '#444444';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  /** Accessible name; the tab shows only its icon. */
  label: string;
  /** Icon drawn in the tab. */
  icon: ComponentType<TabIconProps>;
  /** `true` for the tab on screen. Given by the tab navigator. */
  isFocused?: boolean;
  /** Address of the tab, given by the tab navigator; not used by the button. */
  href?: string;
};

/**
 * One tab of the bottom bar: an icon only, inside a black pill when the tab is active.
 * The tab navigator passes `isFocused` and `onPress` (see `TabTrigger asChild`).
 *
 * @param props.label Accessible name.
 * @param props.icon Icon component.
 * @param props.isFocused `true` when the tab is active.
 * @returns A `Pressable` with the `tab` role.
 */
export function TabButton({ label, icon: Icon, isFocused = false, href: _href, ...rest }: Props) {
  return (
    <Pressable
      {...rest}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={[styles.tab, isFocused && styles.active]}
    >
      <Icon color={isFocused ? colors.onPrimary : INACTIVE_ICON} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tab: {
    flex: 1,
    minHeight: minTouchSize + 4,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  active: { backgroundColor: colors.primary },
});
