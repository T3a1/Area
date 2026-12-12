import { StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../components/AppButton';
import { Screen } from '../components/Screen';
import { serverHost } from '../components/ServerChip';
import { strings } from '../i18n';
import { colors, fontSize, fontWeight } from '../theme';

type Props = {
  serverAddress: string;
  signingOut: boolean;
  onSignOut: () => void;
};

/**
 * Temporary home screen: shows the server and lets the user sign out.
 * The workflow list replaces it in a later issue.
 *
 * @param props.serverAddress Server the user is signed in to.
 * @param props.signingOut `true` while the sign-out request runs.
 * @param props.onSignOut Called by the sign-out button.
 * @returns The home screen.
 */
export function HomeScreen({ serverAddress, signingOut, onSignOut }: Props) {
  return (
    <Screen style={styles.screen}>
      <Text style={styles.title} accessibilityRole="header">
        {strings.homeTitle}
      </Text>
      <View>
        <Text style={styles.label}>{strings.connectedTo}</Text>
        <Text style={styles.address}>{serverHost(serverAddress)}</Text>
      </View>
      <AppButton title={strings.signOut} onPress={onSignOut} loading={signingOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { justifyContent: 'center' },
  title: {
    color: colors.text,
    fontSize: fontSize.xxl,
    fontWeight: fontWeight.heavy,
    letterSpacing: -1,
  },
  label: { color: colors.textMuted, fontSize: fontSize.s },
  address: { color: colors.text, fontSize: fontSize.l, fontWeight: fontWeight.bold },
});
