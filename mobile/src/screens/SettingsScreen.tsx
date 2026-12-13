import { StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../components/AppButton';
import { Screen } from '../components/Screen';
import { strings } from '../i18n';
import { colors, fontSize, fontWeight, radius, spacing } from '../theme';

type Props = {
  /** Address of the server the app talks to. */
  serverAddress: string;
  /** Version of the app, e.g. `0.2.0`. */
  version: string;
  /** `true` while the sign-out request runs. */
  signingOut: boolean;
  onSignOut: () => void;
};

/**
 * Settings of the signed-in user: the server address (read only), sign-out and the app
 * version. The server address can only be changed when signed out, from the login screen.
 *
 * @param props.serverAddress Address of the configured server.
 * @param props.version Version of the app.
 * @param props.signingOut `true` while the sign-out request runs.
 * @param props.onSignOut Called by the sign-out button.
 * @returns The settings screen.
 */
export function SettingsScreen({ serverAddress, version, signingOut, onSignOut }: Props) {
  return (
    <Screen style={styles.screen} edges={['top', 'right', 'left']}>
      <Text style={styles.title} accessibilityRole="header">
        {strings.settingsTitle}
      </Text>
      <View style={styles.group}>
        <View style={styles.row} accessible>
          <Text style={styles.rowTitle}>{strings.serverAddressTitle}</Text>
          <Text style={styles.rowValue}>{serverAddress}</Text>
        </View>
      </View>
      <View style={styles.account}>
        <AppButton
          title={strings.signOut}
          variant="outline"
          loading={signingOut}
          onPress={onSignOut}
        />
        <Text style={styles.version}>{`${strings.appVersion} ${version}`}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingHorizontal: spacing.l, paddingBottom: 0, gap: 14 },
  title: {
    color: colors.text,
    fontSize: fontSize.xxxl,
    fontWeight: fontWeight.heavy,
    letterSpacing: -1,
    paddingHorizontal: spacing.xs,
  },
  group: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.l,
  },
  row: { minHeight: 64, justifyContent: 'center', gap: 2 },
  rowTitle: { color: colors.text, fontSize: fontSize.ms, fontWeight: fontWeight.bold },
  rowValue: { color: colors.textMuted, fontSize: fontSize.xs },
  account: { gap: 10 },
  version: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' },
});
