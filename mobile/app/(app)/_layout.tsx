import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_COLOR, TabButton } from '../../src/components/TabButton';
import { ServicesIcon, SettingsIcon, WorkflowsIcon } from '../../src/components/TabIcons';
import { strings } from '../../src/i18n';
import { colors, spacing } from '../../src/theme';

/**
 * Screens of the signed-in user, with the bottom tab bar. The Android back button goes back
 * to the first tab (workflows), then leaves the app. History (#93) adds one `TabTrigger`.
 *
 * @returns The current tab, then the tab bar.
 */
export default function AppTabs() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs style={styles.tabs} options={{ backBehavior: 'firstRoute' }}>
      <TabSlot />
      <TabList accessibilityRole="tablist" style={[styles.bar, { marginBottom: insets.bottom + spacing.s }]}>
        <TabTrigger name="index" href="/" asChild>
          <TabButton label={strings.workflowsTitle} icon={WorkflowsIcon} />
        </TabTrigger>
        <TabTrigger name="services" href="/services" asChild>
          <TabButton label={strings.servicesTitle} icon={ServicesIcon} />
        </TabTrigger>
        <TabTrigger name="settings" href="/settings" asChild>
          <TabButton label={strings.settingsTitle} icon={SettingsIcon} />
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabs: { flex: 1, backgroundColor: colors.background },
  bar: {
    flexDirection: 'row',
    gap: spacing.xs,
    padding: 6,
    marginTop: spacing.s,
    marginHorizontal: spacing.l,
    borderRadius: 32,
    backgroundColor: TAB_BAR_COLOR,
  },
});
