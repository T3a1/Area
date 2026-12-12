import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ApiClient } from '../api/client';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../auth/password';
import { AppButton } from '../components/AppButton';
import { AppTextInput } from '../components/AppTextInput';
import { BackButton } from '../components/BackButton';
import { ErrorMessage } from '../components/ErrorMessage';
import { PasswordStrengthMeter } from '../components/PasswordStrengthMeter';
import { Screen } from '../components/Screen';
import { TextLink } from '../components/TextLink';
import { strings } from '../i18n';
import { colors, fontSize, fontWeight, radius, spacing } from '../theme';

/** Longest email the server accepts (`RegisterDto`). */
const EMAIL_MAX_LENGTH = 254;

/** Loose email check: the server validates the address itself. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+$/;

type Props = {
  api: ApiClient;
  initialEmail?: string;
  onRegistered: (email: string) => void;
  onGoToLogin: () => void;
};

/**
 * Account creation form: email, password with a strength meter.
 *
 * @param props.api Client of the configured server.
 * @param props.initialEmail Email to prefill, e.g. when the user comes back to fix it.
 * @param props.onRegistered Called with the email once the server has accepted the account.
 * @param props.onGoToLogin Called by the back button and the "Sign in" link.
 * @returns The register screen.
 */
export function RegisterScreen({ api, initialEmail = '', onRegistered, onGoToLogin }: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  /**
   * Checks the form, then asks the server to create the account.
   * Sets an error message if the form is invalid or the request fails.
   */
  async function submit() {
    const address = email.trim();
    if (!EMAIL_PATTERN.test(address)) {
      setError(strings.emailInvalid);
      return;
    }
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(strings.passwordTooShort);
      return;
    }
    setSubmitting(true);
    try {
      // 202 has no body: read it as text so an empty response is not parsed as JSON.
      const { response } = await api.POST('/auth/register', {
        body: { email: address, password },
        parseAs: 'text',
      });
      if (response.ok) {
        setError(null);
        onRegistered(address);
        return;
      }
      setError(response.status === 400 ? strings.registerRejected : strings.serverUnreachable);
    } catch {
      setError(strings.serverUnreachable);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <BackButton onPress={onGoToLogin} />
        <View style={styles.hero}>
          <Text style={styles.title} accessibilityRole="header">
            {strings.registerTitle}
          </Text>
          <Text style={styles.subtitle}>{strings.registerSubtitle}</Text>
        </View>
        <View style={styles.form}>
          <AppTextInput
            label={strings.emailLabel}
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
          <View style={styles.password}>
            <AppTextInput
              label={strings.passwordLabel}
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={submit}
              maxLength={PASSWORD_MAX_LENGTH}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="done"
            />
            <PasswordStrengthMeter password={password} />
          </View>
        </View>
        {error !== null && <ErrorMessage>{error}</ErrorMessage>}
        <AppButton title={strings.registerSubmit} onPress={submit} loading={submitting} />
        <View style={styles.spacer} />
        <View style={styles.footer}>
          <Text style={styles.footerText}>{strings.haveAccount}</Text>
          <TextLink title={strings.signIn} onPress={onGoToLogin} />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: 18 },
  hero: {
    gap: 6,
    padding: 20,
    borderRadius: radius.xl,
    backgroundColor: colors.mint,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.xxl,
    fontWeight: fontWeight.heavy,
    lineHeight: 38,
    letterSpacing: -1,
  },
  subtitle: { color: colors.textSecondary, fontSize: fontSize.ms, lineHeight: 22 },
  form: { gap: spacing.m },
  password: { gap: spacing.s },
  spacer: { flex: 1 },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  footerText: { color: colors.textMuted, fontSize: fontSize.ms },
});
