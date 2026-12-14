import { StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../components/AppButton';
import { MailIllustration } from '../components/MailIllustration';
import { Screen } from '../components/Screen';
import { TextLink } from '../components/TextLink';
import { strings } from '../i18n';
import { colors, fontFamily, fontSize, fontWeight } from '../theme';

type Props = {
  email: string;
  onGoToLogin: () => void;
  onChangeEmail: () => void;
};

/**
 * Shown after registration: the user must open the link sent by email.
 * The link opens the web client, so this screen never calls `/auth/confirm`.
 *
 * @param props.email Address the confirmation link was sent to.
 * @param props.onGoToLogin Called once the user says the address is confirmed.
 * @param props.onChangeEmail Called to go back to the form and fix the address.
 * @returns The "check your inbox" screen.
 */
export function VerifyEmailScreen({ email, onGoToLogin, onChangeEmail }: Props) {
  return (
    <Screen style={styles.screen}>
      <MailIllustration />
      <View style={styles.texts}>
        <Text style={styles.title} accessibilityRole="header">
          {strings.verifyEmailTitle}
        </Text>
        <Text style={styles.body}>
          {strings.verifyEmailBefore}
          <Text style={styles.email}>{email}</Text>
          {strings.verifyEmailAfter}
        </Text>
      </View>
      <View style={styles.spacer} />
      <View style={styles.actions}>
        <AppButton title={strings.verifyEmailConfirmed} onPress={onGoToLogin} />
        <TextLink title={strings.verifyEmailWrongAddress} onPress={onChangeEmail} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 24 },
  texts: { gap: 10 },
  title: {
    color: colors.text,
    fontFamily,
    fontSize: fontSize.xxl,
    fontWeight: fontWeight.heavy,
    lineHeight: 38,
    letterSpacing: -1,
  },
  body: { color: colors.textSecondary, fontFamily, fontSize: fontSize.m, lineHeight: 24 },
  email: { color: colors.text, fontWeight: fontWeight.bold },
  spacer: { flex: 1 },
  actions: { gap: 10 },
});
