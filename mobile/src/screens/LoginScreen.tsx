import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ApiClient } from '../api/client';
import { EMAIL_MAX_LENGTH, isValidEmail } from '../auth/email';
import { signInWithGoogle } from '../auth/googleSignIn';
import { PASSWORD_MAX_LENGTH } from '../auth/password';
import { saveSession, type Session } from '../auth/session';
import { AppButton } from '../components/AppButton';
import { AppTextInput } from '../components/AppTextInput';
import { ErrorMessage } from '../components/ErrorMessage';
import { GoogleLogo } from '../components/GoogleLogo';
import { ProviderButton } from '../components/ProviderButton';
import { Screen } from '../components/Screen';
import { ServerChip } from '../components/ServerChip';
import { TextLink } from '../components/TextLink';
import { strings } from '../i18n';
import { colors, fontFamily, fontSize, fontWeight, spacing } from '../theme';

/** Message for each error status of `POST /auth/login`; any other status means the server failed. */
const LOGIN_ERRORS: Record<number, string> = {
  400: strings.loginInvalidCredentials,
  401: strings.loginInvalidCredentials,
  403: strings.loginNotConfirmed,
};

type Props = {
  api: ApiClient;
  serverAddress: string;
  initialEmail?: string;
  onLoggedIn: (session: Session) => void;
  onGoToRegister: () => void;
  onChangeServer: () => void;
};

/**
 * Sign-in form, then "Continue with Google". On success the session is stored, so it survives
 * a restart.
 *
 * @param props.api Client of the configured server.
 * @param props.serverAddress Server address, shown in the chip at the top.
 * @param props.initialEmail Email to prefill, e.g. right after registration.
 * @param props.onLoggedIn Called with the session once it is stored.
 * @param props.onGoToRegister Called by the "Create an account" link.
 * @param props.onChangeServer Called by the server chip.
 * @returns The login screen.
 */
export function LoginScreen({
  api,
  serverAddress,
  initialEmail = '',
  onLoggedIn,
  onGoToRegister,
  onChangeServer,
}: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  /**
   * Checks the form, then signs in. Sets an error message if anything fails.
   */
  async function submit() {
    const address = email.trim();
    if (!isValidEmail(address)) {
      setError(strings.emailInvalid);
      return;
    }
    if (password === '') {
      setError(strings.passwordRequired);
      return;
    }
    setSubmitting(true);
    try {
      setError(await logIn(address));
    } finally {
      setSubmitting(false);
    }
  }

  /**
   * Asks the server for a session, stores it and reports it.
   *
   * @param address Trimmed email.
   * @returns `null` on success, otherwise the message to show.
   */
  async function logIn(address: string): Promise<string | null> {
    let session: Session;
    try {
      const { data, response } = await api.POST('/auth/login', {
        body: { email: address, password },
      });
      if (data === undefined)
        return LOGIN_ERRORS[response.status] ?? strings.serverUnreachable;
      session = data;
    } catch {
      return strings.serverUnreachable;
    }
    try {
      await saveSession(session);
    } catch {
      return strings.sessionSaveFailed;
    }
    onLoggedIn(session);
    return null;
  }

  /**
   * Signs in with Google in a Custom Tab. A cancel leaves the screen as it was.
   */
  async function continueWithGoogle() {
    setError(null);
    setGoogleBusy(true);
    try {
      const result = await signInWithGoogle(api, serverAddress);
      if (result.type === 'success')
        onLoggedIn(result.session);
      else if (result.type === 'error')
        setError(result.message);
    } finally {
      setGoogleBusy(false);
    }
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <ServerChip address={serverAddress} onPress={onChangeServer} />
        <Text style={styles.title} accessibilityRole="header">
          {strings.loginTitle}
        </Text>
        <View style={styles.form}>
          <AppTextInput
            label={strings.emailLabel}
            placeholder={strings.emailPlaceholder}
            value={email}
            onChangeText={setEmail}
            maxLength={EMAIL_MAX_LENGTH}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
          />
          <AppTextInput
            label={strings.passwordLabel}
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
            maxLength={PASSWORD_MAX_LENGTH}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
          />
        </View>
        {error !== null && <ErrorMessage>{error}</ErrorMessage>}
        <AppButton
          title={strings.signIn}
          onPress={submit}
          loading={submitting}
          disabled={googleBusy}
        />
        <View style={styles.divider}>
          <View style={styles.line} />
          <Text style={styles.dividerText}>{strings.or}</Text>
          <View style={styles.line} />
        </View>
        <ProviderButton
          title={strings.continueWithGoogle}
          logo={<GoogleLogo />}
          color={colors.yellow}
          onPress={continueWithGoogle}
          loading={googleBusy}
          disabled={submitting}
        />
        <View style={styles.spacer} />
        <View style={styles.footer}>
          <Text style={styles.footerText}>{strings.noAccount}</Text>
          <TextLink title={strings.registerTitle} onPress={onGoToRegister} />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: 18 },
  title: {
    color: colors.text,
    fontFamily,
    fontSize: fontSize.xxxl,
    fontWeight: fontWeight.heavy,
    lineHeight: 40,
    letterSpacing: -1,
  },
  form: { gap: spacing.m },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  line: { flex: 1, height: 1, backgroundColor: colors.track },
  dividerText: { color: colors.textMuted, fontFamily, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  spacer: { flex: 1 },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  footerText: { color: colors.textMuted, fontFamily, fontSize: fontSize.ms },
});
