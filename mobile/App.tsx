import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Button, StyleSheet, Text, View } from 'react-native';
import { loadServerAddress } from './src/config/serverAddress';
import { ServerAddressScreen } from './src/screens/ServerAddressScreen';
import { strings } from './src/strings';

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
    content = <ActivityIndicator size="large" />;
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
      <View style={styles.home}>
        <Text style={styles.label}>{strings.connectedTo}</Text>
        <Text style={styles.address}>{address}</Text>
        <Button title={strings.change} onPress={() => setEditing(true)} />
      </View>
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
  container: { flex: 1, backgroundColor: '#fff', justifyContent: 'center' },
  home: { padding: 24, gap: 12 },
  label: { fontSize: 16, color: '#111111' },
  address: { fontSize: 18, fontWeight: 'bold', color: '#111111' },
});
