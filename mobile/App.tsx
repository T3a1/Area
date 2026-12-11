import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { AppButton } from './src/components/AppButton';
import { Screen } from './src/components/Screen';
import { loadServerAddress } from './src/config/serverAddress';
import { ServerAddressScreen } from './src/screens/ServerAddressScreen';
import { strings } from './src/i18n';
import { colors, fontSize, fontWeight } from './src/theme';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [address, setAddress] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    loadServerAddress()
      .then(setAddress)
      .catch(() => setAddress(null))
      .finally(() => setLoading(false));
  }, []);

  let content;
  if (loading) {
    content = <ActivityIndicator size="large" color={colors.primary} />;
  } else if (address === null || editing) {
    content = (
      <ServerAddressScreen
        initialAddress={address ?? ''}
        onSaved={(saved) => {
          setAddress(saved);
          setEditing(false);
        }}
      />
    );
  } else {
    // Placeholder until the login screen (#88).
    content = (
      <Screen style={styles.centered}>
        <Text style={styles.label}>{strings.connectedTo}</Text>
        <Text style={styles.address}>{address}</Text>
        <AppButton title={strings.change} onPress={() => setEditing(true)} />
      </Screen>
    );
  }

  return (
    <View style={styles.container}>
      {content}
      <StatusBar style="dark" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, justifyContent: 'center' },
  centered: { justifyContent: 'center' },
  label: { fontSize: fontSize.m, color: colors.text },
  address: { fontSize: fontSize.l, fontWeight: fontWeight.bold, color: colors.text },
});
