import { useEffect, useState } from 'react';
import { Button, StyleSheet, Text, TextInput, View } from 'react-native';
import { makeRedirectUri, useAuthRequest } from 'expo-auth-session';
import { useT } from './src/i18n';
import { loadServerUrl, normaliseServerUrl, saveServerUrl } from './src/settings';
import { ping } from './src/ping';
import { GITHUB_CLIENT_ID, GITHUB_DISCOVERY, GITHUB_SCOPES, REDIRECT_PATH, REDIRECT_SCHEME } from './src/oauth';

// area-spike://oauth/callback, must match the GitHub OAuth app.
const redirectUri = makeRedirectUri({ scheme: REDIRECT_SCHEME, path: REDIRECT_PATH });

export default function App() {
  const t = useT();
  const [serverUrl, setServerUrl] = useState('');
  const [message, setMessage] = useState('');

  // Step 4: authorization code + PKCE; the library checks `state` when the redirect comes back.
  const [request, response, promptAsync] = useAuthRequest(
    { clientId: GITHUB_CLIENT_ID, redirectUri, scopes: GITHUB_SCOPES, usePKCE: true },
    GITHUB_DISCOVERY,
  );

  // Step 1: reload the saved address at startup.
  useEffect(() => {
    loadServerUrl().then(setServerUrl);
  }, []);

  useEffect(() => {
    if (response?.type === 'success')
      setMessage(t('oauthOk', { code: response.params.code }));
    else if (response?.type === 'error')
      setMessage(t('oauthError', { error: response.params.error ?? '?' }));
    else if (response)
      setMessage(t('oauthCancel'));
  }, [response]);

  const save = async () => {
    const url = normaliseServerUrl(serverUrl);
    if (!url)
      return setMessage(t('invalidUrl'));
    await saveServerUrl(url);
    setServerUrl(url);
    setMessage(t('saved'));
  };

  // Step 2: GET /ping.
  const onPing = async () => {
    setMessage(t('pinging'));
    const result = await ping(serverUrl);
    setMessage(result.ok ? t('pingOk', { status: result.status }) : t('pingError', { error: result.error }));
  };

  return (
    <View style={styles.screen}>
      <Text>{t('serverAddress')}</Text>
      <TextInput
        value={serverUrl}
        onChangeText={setServerUrl}
        placeholder={t('serverAddressHint')}
        autoCapitalize="none"
        keyboardType="url"
        style={styles.input}
      />
      <Button title={t('save')} onPress={save} />
      <Button title={t('ping')} onPress={onPing} />
      <Button title={t('login')} onPress={() => promptAsync()} disabled={!request} />
      <Text accessibilityLiveRegion="polite">{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16, paddingTop: 64, gap: 12, backgroundColor: '#fff' },
  input: { borderWidth: 1, borderColor: '#888', borderRadius: 4, padding: 8 },
});
