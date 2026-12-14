import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { AppButton } from '../components/AppButton';
import { AppTextInput } from '../components/AppTextInput';
import { ErrorMessage } from '../components/ErrorMessage';
import { Screen } from '../components/Screen';
import { normalizeServerAddress, saveServerAddress } from '../config/serverAddress';
import { strings } from '../i18n';
import { colors, fontFamily, fontSize, fontWeight } from '../theme';

type Props = {
  initialAddress?: string;
  onSaved: (address: string) => void;
};

export function ServerAddressScreen({ initialAddress = '', onSaved }: Props) {
  const [value, setValue] = useState(initialAddress);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  /**
   * Saves the server address if valid, otherwise sets an error message.
   * If saving fails, sets an error message.
   */
  async function save() {
    const address = normalizeServerAddress(value);
    if (address === null) {
      setError(strings.serverAddressInvalid);
      return;
    }
    setSaving(true);
    try {
      await saveServerAddress(address);
      setError(null);
      onSaved(address);
    } catch {
      setError(strings.serverAddressSaveFailed);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen style={styles.centered}>
      <Text style={styles.title} accessibilityRole="header">
        {strings.serverAddressTitle}
      </Text>
      <Text style={styles.hint}>{strings.serverAddressHint}</Text>
      <AppTextInput
        label={strings.serverAddressLabel}
        placeholder="https://"
        value={value}
        onChangeText={setValue}
        onSubmitEditing={save}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="done"
      />
      {error !== null && <ErrorMessage>{error}</ErrorMessage>}
      <AppButton title={strings.save} onPress={save} loading={saving} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { justifyContent: 'center' },
  title: { fontFamily, fontSize: fontSize.xl, fontWeight: fontWeight.bold, color: colors.text },
  hint: { fontFamily, fontSize: fontSize.m, color: colors.text },
});
