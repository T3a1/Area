import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type { ApiClient } from '../api/client';
import { AppButton } from '../components/AppButton';
import { ErrorMessage } from '../components/ErrorMessage';
import { Screen } from '../components/Screen';
import { strings } from '../i18n';
import { colors, fontFamily, fontSize, fontWeight, radius, spacing } from '../theme';

type Props = {
  api: ApiClient;
  /** Address of the server the app talks to. */
  serverAddress: string;
  /** Version of the app, e.g. `0.2.0`. */
  version: string;
  /** `true` while the sign-out request runs. */
  signingOut: boolean;
  onSignOut: () => void;
};

/** State of the account card, loaded from `GET /me`. */
type AccountState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; email: string };

/**
 * Settings of the signed-in user: their account, the server address (read only), sign-out and
 * the app version. The server address can only be changed when signed out, from the login
 * screen.
 *
 * @param props.api Client of the configured server, with the session token.
 * @param props.serverAddress Address of the configured server.
 * @param props.version Version of the app.
 * @param props.signingOut `true` while the sign-out request runs.
 * @param props.onSignOut Called by the sign-out button.
 * @returns The settings screen.
 */
export function SettingsScreen({ api, serverAddress, version, signingOut, onSignOut }: Props) {
  const [account, setAccount] = useState<AccountState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    const load = async (): Promise<AccountState> => {
      try {
        const { data } = await api.GET('/me');
        return data === undefined
          ? { status: 'error', message: strings.accountLoadFailed }
          : { status: 'ready', email: data.email };
      } catch {
        return { status: 'error', message: strings.serverUnreachable };
      }
    };
    void load().then((state) => {
      if (active)
        setAccount(state);
    });
    return () => {
      active = false;
    };
  }, [api]);

  return (
    <Screen style={styles.screen} edges={['top', 'right', 'left']}>
      <Text style={styles.title} accessibilityRole="header">
        {strings.settingsTitle}
      </Text>
      {account.status === 'error' ? (
        <ErrorMessage>{account.message}</ErrorMessage>
      ) : (
        <AccountCard email={account.status === 'ready' ? account.email : null} />
      )}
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

/**
 * Account card: initials in a black circle, the name part of the email, then the full email.
 * The API gives no display name, so the part before `@` stands for it.
 *
 * @param props.email Email of the account, or `null` while it loads.
 * @returns The violet card.
 */
function AccountCard({ email }: { email: string | null }) {
  if (email === null) {
    return (
      <View style={styles.card}>
        <ActivityIndicator color={colors.primary} accessibilityLabel={strings.loading} />
      </View>
    );
  }
  const name = email.split('@')[0];
  return (
    <View style={styles.card} accessible>
      <View style={styles.avatar} importantForAccessibility="no-hide-descendants">
        <Text style={styles.initials}>{name.slice(0, 2).toUpperCase()}</Text>
      </View>
      <View style={styles.identity}>
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        <Text style={styles.email} numberOfLines={1}>{email}</Text>
      </View>
    </View>
  );
}

const AVATAR = 52;

const styles = StyleSheet.create({
  screen: { paddingHorizontal: spacing.l, paddingBottom: 0, gap: 14 },
  title: {
    color: colors.text,
    fontFamily,
    fontSize: fontSize.xxxl,
    fontWeight: fontWeight.heavy,
    letterSpacing: -1,
    paddingHorizontal: spacing.xs,
  },
  card: {
    minHeight: AVATAR + 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: spacing.l,
    borderRadius: radius.xl,
    backgroundColor: colors.violet,
  },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  initials: { color: colors.onPrimary, fontFamily, fontSize: fontSize.l, fontWeight: fontWeight.heavy },
  identity: { flex: 1, gap: 2 },
  name: { color: colors.text, fontFamily, fontSize: fontSize.ml, fontWeight: fontWeight.heavy },
  email: { color: colors.textSecondary, fontFamily, fontSize: fontSize.s },
  group: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.l,
  },
  row: { minHeight: 64, justifyContent: 'center', gap: 2 },
  rowTitle: { color: colors.text, fontFamily, fontSize: fontSize.ms, fontWeight: fontWeight.bold },
  rowValue: { color: colors.textMuted, fontFamily, fontSize: fontSize.xs },
  account: { gap: 10 },
  version: { color: colors.textMuted, fontFamily, fontSize: fontSize.xs, textAlign: 'center' },
});
