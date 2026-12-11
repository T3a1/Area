import { useState } from 'react';
import { Button, KeyboardAvoidingView, StyleSheet, Text, TextInput } from 'react-native';
import { normalizeServerAddress, saveServerAddress } from '../config/serverAddress';
import { strings } from '../strings';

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
    <KeyboardAvoidingView style={styles.container} behavior="padding">
      <Text style={styles.title} accessibilityRole="header">
        {strings.serverAddressTitle}
      </Text>
      <Text style={styles.hint}>{strings.serverAddressHint}</Text>
      <TextInput
        style={styles.input}
        accessibilityLabel={strings.serverAddressLabel}
        placeholder="https://"
        placeholderTextColor="#767676"
        value={value}
        onChangeText={setValue}
        onSubmitEditing={save}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="done"
      />
      {error !== null && (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
      <Button title={strings.save} onPress={save} disabled={saving} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  // Explicit colors: the app is light-only, but Android dark mode would otherwise
  // give the input white text on our white background.
  container: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: '#FFFFFF' },
  title: { fontSize: 24, fontWeight: 'bold', color: '#111111' },
  hint: { fontSize: 16, color: '#111111' },
  input: {
    borderWidth: 1,
    borderColor: '#767676',
    borderRadius: 4,
    padding: 12,
    fontSize: 16,
    color: '#111111',
    backgroundColor: '#FFFFFF',
  },
  error: { color: '#B00020', fontSize: 16 },
});
